import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import {
  StatistiquesDocumentsTableau,
  StatistiquesEcolesTableau,
  StatistiquesSignalementsTableau,
  StatistiquesUtilisateursTableau,
} from '../models/tableau-de-bord';

@Injectable({
  providedIn: 'root',
})
export class TableauDeBordApiService {
  private readonly http = inject(HttpClient);

  statistiquesEcoles(): Observable<StatistiquesEcolesTableau> {
    return this.http.get<StatistiquesEcolesTableau>(`${environment.apiUrl}/ecoles/statistiques`);
  }

  statistiquesUtilisateurs(): Observable<StatistiquesUtilisateursTableau> {
    return this.http.get<StatistiquesUtilisateursTableau>(`${environment.apiUrl}/utilisateurs/statistiques`);
  }

  statistiquesDocuments(): Observable<StatistiquesDocumentsTableau> {
    return this.http.get<StatistiquesDocumentsTableau>(`${environment.apiUrl}/documents/statistiques`);
  }

  statistiquesSignalements(): Observable<StatistiquesSignalementsTableau> {
    return this.http.get<StatistiquesSignalementsTableau>(`${environment.apiUrl}/signalements/statistiques`);
  }
}
