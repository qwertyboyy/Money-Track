import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';
import { api } from '@/services/api';
import type { ApiResponse, ReceiptDraft } from '@/types/api';

export class CameraPermissionError extends Error {}

export async function pickReceiptPhoto(camera: boolean): Promise<ImagePicker.ImagePickerAsset | null> {
  if (camera) {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new CameraPermissionError(permission.canAskAgain
      ? 'Izinkan kamera untuk memotret struk, atau pilih foto dari galeri.'
      : 'Izin kamera ditolak. Aktifkan Kamera di Pengaturan aplikasi, atau pilih foto dari galeri.');
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsEditing: false };
  const result = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  return result.canceled ? null : result.assets[0];
}

export async function scanReceipt(asset: ImagePicker.ImagePickerAsset): Promise<ReceiptDraft> {
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > 3072) context.resize(asset.width >= asset.height ? { width: 3072 } : { height: 3072 });
  const image = await context.renderAsync();
  try {
    const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
    if (!result.base64 || result.base64.length * 3 / 4 > 6 * 1024 * 1024) throw new Error('Foto struk terlalu besar. Ambil foto dengan resolusi lebih kecil.');
    const form = new FormData();
    if (Platform.OS === 'web') {
      const blob = await (await fetch(`data:image/jpeg;base64,${result.base64}`)).blob();
      form.append('photo', blob, 'receipt.jpg');
    } else form.append('photo', { uri: result.uri, name: 'receipt.jpg', type: 'image/jpeg' } as unknown as Blob);
    const response = await api.post<ApiResponse<ReceiptDraft>>('/receipts/scan', form, {
      timeout: 90000, headers: { 'Content-Type': Platform.OS === 'web' ? undefined : 'multipart/form-data' },
    });
    return response.data.data;
  } finally { image.release(); context.release(); }
}
