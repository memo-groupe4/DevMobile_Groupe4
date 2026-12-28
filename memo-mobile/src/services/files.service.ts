// Fichiers gardés sur le téléphone (documents hors ligne).
import { Platform } from 'react-native';
import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';

const supported = Platform.OS !== 'web';

function folder() {
  const dir = new Directory(Paths.document, 'documents');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

function extension(name: string) {
  return /\.[a-z0-9]{1,5}$/i.exec(name)?.[0].toLowerCase() ?? '';
}

async function sha256(file: File) {
  const digest = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, await file.bytes());
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export const filesService = {
  supported,

  /** Télécharge un fichier et vérifie son empreinte. Renvoie son URI locale. */
  async download(url: string, versionId: string, fileName: string, expectedSha256: string): Promise<string> {
    if (!supported) throw new Error('Téléchargement indisponible dans le navigateur.');
    const target = new File(folder(), versionId + extension(fileName));
    if (target.exists) target.delete();
    await File.downloadFileAsync(url, target);
    if (expectedSha256 && (await sha256(target)) !== expectedSha256.toLowerCase()) {
      target.delete();
      throw new Error('Fichier corrompu pendant le téléchargement.');
    }
    return target.uri;
  },

  /** Copie temporaire pour l'affichage (document non gardé hors ligne). */
  async downloadTemporary(url: string, versionId: string, fileName: string): Promise<string> {
    if (!supported) return url;
    const target = new File(Paths.cache, versionId + extension(fileName));
    if (!target.exists) await File.downloadFileAsync(url, target);
    return target.uri;
  },

  exists(uri: string) {
    return supported && new File(uri).exists;
  },

  remove(uri: string) {
    if (!supported) return;
    const file = new File(uri);
    if (file.exists) file.delete();
  },

  removeAll() {
    if (!supported) return;
    const dir = new Directory(Paths.document, 'documents');
    if (dir.exists) dir.delete();
  },

  freeSpace() {
    return supported ? Paths.availableDiskSpace : 0;
  }
};
