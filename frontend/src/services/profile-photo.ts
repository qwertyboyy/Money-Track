import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { api } from '@/services/api';
import type { ApiResponse, User } from '@/types/api';

export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

export async function pickProfilePhoto(): Promise<ImagePicker.ImagePickerAsset | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
  return result.canceled ? null : result.assets[0];
}

export async function uploadProfilePhoto(asset: ImagePicker.ImagePickerAsset): Promise<{ user: User; bytes: number }> {
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > 1280) context.resize(asset.width >= asset.height ? { width: 1280 } : { height: 1280 });
  const image = await context.renderAsync();
  try {
    for (const quality of [0.9, 0.75, 0.55, 0.35, 0.2]) {
      const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: quality, base64: true });
      if (!result.base64) throw new Error('Foto belum dapat diproses. Pilih foto lain.');
      const padding = result.base64.endsWith('==') ? 2 : result.base64.endsWith('=') ? 1 : 0;
      const bytes = Math.floor(result.base64.length * 3 / 4) - padding;
      if (bytes > MAX_PHOTO_BYTES) continue;
      const form = new FormData();
      if (Platform.OS === 'web') {
        const blob = await (await fetch(`data:image/jpeg;base64,${result.base64}`)).blob();
        form.append('photo', blob, 'profile.jpg');
      } else form.append('photo', { uri: result.uri, name: 'profile.jpg', type: 'image/jpeg' } as unknown as Blob);
      const response = await api.post<ApiResponse<User>>('/profile/photo', form, {
        headers: { 'Content-Type': Platform.OS === 'web' ? undefined : 'multipart/form-data' },
      });
      return { user: response.data.data, bytes };
    }
    throw new Error('Foto masih melebihi 2 MB setelah kompresi. Pilih foto dengan resolusi lebih kecil.');
  } finally { image.release(); context.release(); }
}

export async function removeProfilePhoto(): Promise<User> {
  const response = await api.delete<ApiResponse<User>>('/profile/photo');
  return response.data.data;
}
