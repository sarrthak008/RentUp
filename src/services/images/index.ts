import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';

import { uuid } from '@/utils/uuid';

async function persist(uri: string, prefix: string): Promise<string> {
  const directory = new Directory(Paths.document, 'images');
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  const extension = uri.split('.').pop()?.split('?')[0]?.toLowerCase();
  const safeExtension = extension && extension.length <= 5 ? extension : 'jpg';
  const source = new File(uri);
  const destination = new File(directory, `${prefix}-${uuid()}.${safeExtension}`);
  await source.copy(destination);
  return destination.uri;
}

export async function pickImageFromLibrary(prefix = 'image'): Promise<string | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) throw new Error('Photo library permission was not granted.');
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.75,
    allowsEditing: true,
    aspect: prefix === 'logo' ? [1, 1] : undefined,
  });
  if (result.canceled || !result.assets[0]) return null;
  return persist(result.assets[0].uri, prefix);
}

export async function captureImage(prefix = 'receipt'): Promise<string | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) throw new Error('Camera permission was not granted.');
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    quality: 0.75,
    allowsEditing: false,
  });
  if (result.canceled || !result.assets[0]) return null;
  return persist(result.assets[0].uri, prefix);
}

export async function deleteStoredImage(uri: string | null | undefined): Promise<void> {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Best-effort cleanup only.
  }
}
