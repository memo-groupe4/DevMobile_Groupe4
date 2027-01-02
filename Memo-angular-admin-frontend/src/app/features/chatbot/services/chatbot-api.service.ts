import {
  HttpClient,
  HttpDownloadProgressEvent,
  HttpErrorResponse,
  HttpEventType,
  HttpParams,
} from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, concatMap, defer, from, Observable, throwError } from 'rxjs';
import { environment } from '@env/environment';
import { sansToastErreur } from '@core/http/http-context';
import { PaginatedResponse } from '@shared/models/page';
import {
  ConversationDetail,
  ConversationResume,
  EtatQuota,
  EvenementFlux,
  Preuve,
} from '../models/chatbot';
import { lireFlux } from '../utils/flux.util';

@Injectable({
  providedIn: 'root',
})
export class ChatbotApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/rag`;

  /**
   * Pose une question et émet la réponse au fil de l'eau. Passer par HttpClient garde le jeton et
   * son rafraîchissement automatiques. Se désabonner arrête la rédaction côté serveur.
   */
  poser(question: string, conversationId: string | null): Observable<EvenementFlux> {
    return defer(() => {
      let position = 0;
      return this.http
        .post(
          `${this.baseUrl}/questions/flux`,
          { question, ...(conversationId ? { conversation_id: conversationId } : {}) },
          {
            observe: 'events',
            responseType: 'text',
            reportProgress: true,
            context: sansToastErreur(),
          },
        )
        .pipe(
          concatMap((evenement) => {
            let texte: string | null | undefined;
            if (evenement.type === HttpEventType.DownloadProgress) {
              texte = (evenement as HttpDownloadProgressEvent).partialText;
            } else if (evenement.type === HttpEventType.Response) {
              texte = evenement.body;
            }
            if (!texte) return [];
            const lecture = lireFlux(texte, position);
            position = lecture.position;
            return from(lecture.evenements);
          }),
          catchError((err: unknown) => throwError(() => avecCorpsJson(err))),
        );
    });
  }

  conversations(page: number, limit: number): Observable<PaginatedResponse<ConversationResume>> {
    const params = new HttpParams().set('page', page).set('limit', limit);
    return this.http.get<PaginatedResponse<ConversationResume>>(`${this.baseUrl}/conversations`, {
      params,
    });
  }

  conversation(id: string): Observable<ConversationDetail> {
    return this.http.get<ConversationDetail>(`${this.baseUrl}/conversations/${id}`);
  }

  supprimer(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/conversations/${id}`);
  }

  preuve(passageId: string): Observable<Preuve> {
    return this.http.get<Preuve>(`${this.baseUrl}/citations/${passageId}`);
  }

  /** Simple information d'affichage : un échec reste silencieux. */
  quota(): Observable<EtatQuota> {
    return this.http.get<EtatQuota>(`${this.baseUrl}/quota/moi`, { context: sansToastErreur() });
  }
}

/** La réponse est lue en texte : une erreur d'API arrive donc en JSON non décodé. */
function avecCorpsJson(err: unknown): unknown {
  if (!(err instanceof HttpErrorResponse) || typeof err.error !== 'string') return err;
  try {
    return new HttpErrorResponse({
      error: JSON.parse(err.error),
      headers: err.headers,
      status: err.status,
      statusText: err.statusText,
      url: err.url ?? undefined,
    });
  } catch {
    return err;
  }
}
