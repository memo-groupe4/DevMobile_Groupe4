// Ce qu'il faut pour afficher un document : le code de pdf.js et le contenu du fichier.
import { Platform } from 'react-native';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { tr } from '@/i18n';

let pdfjs: Promise<[string, string]> | null = null;

async function readAsset(module: number) {
  const asset = Asset.fromModule(module);
  if (Platform.OS === 'web') return (await fetch(asset.uri)).text();
  await asset.downloadAsync();
  return new File(asset.localUri!).text();
}

export function loadPdfjs() {
  pdfjs ??= Promise.all([
    readAsset(require('../../../../assets/pdfjs/pdf.pdfjs')),
    readAsset(require('../../../../assets/pdfjs/pdf-worker.pdfjs'))
  ]);
  return pdfjs;
}

function fromBlob(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Contenu en base64 : fichier du téléphone, ou URL signée dans le navigateur. */
export async function readBase64(uri: string) {
  if (Platform.OS !== 'web') return new File(uri).base64();
  const res = await fetch(uri);
  if (!res.ok) throw new Error(tr('Le fichier n’a pas pu être téléchargé.'));
  return fromBlob(await res.blob());
}
