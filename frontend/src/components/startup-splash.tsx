import { Image, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';

export function StartupSplash() {
  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <Image
        source={require('../../assets/Ikon N koral di latar biru gelap.png')}
        accessibilityLabel="Logo NARA"
        resizeMode="contain"
        style={styles.logo}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#101724',
  },
  logo: { width: 240, height: 240 },
});
