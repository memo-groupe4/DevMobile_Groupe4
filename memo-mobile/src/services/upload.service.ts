// Import d'un PDF ou d'une image dans un espace (permission « alimenter »).
import { Platform } from 'react-native';
import { File, UploadType } from 'expo-file-system';
import { ApiError, client } from '@/api';
import type { DocumentDepose } from '@/api/types';
import { sessionStore } from './session.store';

export interface UploadFile {
  uri: string;
  name: string;
  mimeType: string;
}

export function mimeFromName(name: string) {
  const ext = name.split('.').pop()?.toLowerCase();
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'png') return 'image/png';
  if (ext === 'heic' || ext === 'heif') return 'image/heic';
  return 'image/jpeg';
}

export async function uploadDocument(file: UploadFile, spaceId: string, title: string): Promise<DocumentDepose> {
  // Renouvelle le jeton avant un envoi long (et échoue proprement si la session est finie)
  await client.request('/auth/me');
  const token = (await sessionStore.get())?.accessToken ?? '';
  const url = `${client.baseUrl}/documents`;
  const headers = { Authorization: `Bearer ${token}`, 'X-Client-Type': 'mobile' };
  const fields = { espace_id: spaceId, titre: title };

  let status: number;
  let body: string;
  if (Platform.OS === 'web') {
    const form = new FormData();
    Object.entries(fields).forEach(([k, v]) => form.append(k, v));
    const blob = await (await fetch(file.uri)).blob();
    form.append('fichier', new Blob([blob], { type: file.mimeType }), file.name);
    const res = await fetch(url, { method: 'POST', headers, body: form });
    status = res.status;
    body = await res.text();
  } else {
    const res = await new File(file.uri).upload(url, {
      uploadType: UploadType.MULTIPART,
      fieldName: 'fichier',
      mimeType: file.mimeType,
      parameters: fields,
      headers
    });
    status = res.status;
    body = res.body;
  }

  if (status < 200 || status >= 300) {
    let message = `Envoi refusé (${status}).`;
    try {
      const parsed = JSON.parse(body) as { message?: string | string[] };
      if (parsed.message) message = [parsed.message].flat().join('\n');
    } catch {
      // réponse non JSON
    }
    throw new ApiError(status, message);
  }
  return JSON.parse(body) as DocumentDepose;
}
