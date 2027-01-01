import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { forkJoin, map, Observable, of, switchMap } from 'rxjs';
import { environment } from '@env/environment';
import { sansToastErreur } from '@core/http/http-context';
import { PaginatedResponse } from '@shared/models/page';
import {
  AccesEspace,
  CreationTypeEspaceForm,
  DocumentEspace,
  EspaceDocumentaire,
  TypeEspace,
  EspacesStatistiques,
  EspacesFiltres,
  PaginatedEspacesResponse,
  CreationEspaceForm,
  ModificationEspaceForm,
  DeplacerEspaceForm,
  StatutEspace,
} from '../models/espace-documentaire';

@Injectable({
  providedIn: 'root',
})
export class EspacesDocumentairesApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/espaces-documentaires`;

  /**
   * Récupère les 4 métriques KPI pour le bandeau bas
   */
  getStatistiques(ecoleId?: string): Observable<EspacesStatistiques> {
    let params = new HttpParams();
    if (ecoleId) {
      params = params.set('ecole_id', ecoleId);
    }
    return this.http.get<EspacesStatistiques>(`${this.baseUrl}/statistiques`, { params });
  }

  /**
   * Récupère l'arbre complet des espaces (les compteurs de documents y sont à zéro)
   */
  getArbre(ecoleId?: string): Observable<EspaceDocumentaire[]> {
    let params = new HttpParams();
    if (ecoleId) {
      params = params.set('ecole_id', ecoleId);
    }
    return this.http.get<EspaceDocumentaire[]>(`${this.baseUrl}/arbre`, { params });
  }

  /**
   * Récupère la liste paginée et filtrée pour la vue liste
   */
  getEspaces(filtres: EspacesFiltres): Observable<PaginatedEspacesResponse> {
    let params = new HttpParams()
      .set('page', (filtres.page || 1).toString())
      .set('limit', (filtres.limit || 10).toString());

    if (filtres.search && filtres.search.trim() !== '') {
      params = params.set('search', filtres.search.trim());
    }
    if (filtres.ecole_id) {
      params = params.set('ecole_id', filtres.ecole_id);
    }
    if (filtres.type_id) {
      params = params.set('type_id', filtres.type_id);
    }
    if (filtres.parent_id) {
      params = params.set('parent_id', filtres.parent_id);
    }
    if (filtres.statut) {
      params = params.set('statut', filtres.statut);
    }

    return this.http.get<PaginatedEspacesResponse>(this.baseUrl, { params });
  }

  /**
   * Récupère tous les espaces, avec leurs compteurs de documents, en parcourant toutes les pages
   * (le backend limite une page à 100 éléments).
   */
  getTousEspaces(ecoleId?: string): Observable<EspaceDocumentaire[]> {
    const page = (numero: number) =>
      this.getEspaces({ page: numero, limit: 100, ecole_id: ecoleId });
    return page(1).pipe(
      switchMap((premiere) =>
        premiere.totalPages <= 1
          ? of([premiere])
          : forkJoin([
              of(premiere),
              ...Array.from({ length: premiere.totalPages - 1 }, (_, i) => page(i + 2)),
            ]),
      ),
      map((pages) => pages.flatMap((p) => p.data)),
    );
  }

  /**
   * Récupère les détails complets d'un espace
   */
  getEspaceById(id: string): Observable<EspaceDocumentaire> {
    return this.http.get<EspaceDocumentaire>(`${this.baseUrl}/${id}`);
  }

  /**
   * Récupère la lignée d'ancêtres d'un espace (pour le fil d'Ariane ou aperçu d'accès)
   */
  getAncetres(id: string): Observable<EspaceDocumentaire[]> {
    return this.http.get<EspaceDocumentaire[]>(`${this.baseUrl}/${id}/ancetres`);
  }

  /**
   * Récupère la liste des écoles visibles par l'utilisateur pour les filtres et formulaires.
   * `/ecoles/options` est ouvert à tout administrateur, contrairement à `/ecoles`
   * (réservé à `gerer_ecoles`).
   */
  getEcoles(): Observable<{ data: { id: string; nom: string }[] }> {
    return this.http
      .get<{ id: string; nom: string }[]>(`${environment.apiUrl}/ecoles/options`)
      .pipe(map((ecoles) => ({ data: ecoles })));
  }

  /**
   * Récupère le catalogue des types d'espaces
   */
  getTypes(ecoleId?: string): Observable<TypeEspace[]> {
    let params = new HttpParams();
    if (ecoleId) {
      params = params.set('ecole_id', ecoleId);
    }
    return this.http.get<TypeEspace[]>(`${this.baseUrl}/types`, { params });
  }

  /**
   * Ajoute un type au catalogue d'une école
   */
  creerType(dto: CreationTypeEspaceForm): Observable<TypeEspace> {
    return this.http.post<TypeEspace>(`${this.baseUrl}/types`, dto);
  }

  /**
   * Personnes affectées directement à l'espace (demande `gerer_utilisateurs` dans son école)
   */
  getAcces(espaceId: string): Observable<AccesEspace[]> {
    return this.http.get<AccesEspace[]>(`${environment.apiUrl}/affectations/espaces/${espaceId}`);
  }

  /**
   * Premiers documents de l'espace, limités à ceux que l'utilisateur peut voir
   */
  getDocuments(espaceId: string, limit = 20): Observable<PaginatedResponse<DocumentEspace>> {
    const params = new HttpParams().set('page', 1).set('limit', limit).set('espace_id', espaceId);
    return this.http.get<PaginatedResponse<DocumentEspace>>(`${environment.apiUrl}/documents`, {
      params,
    });
  }

  /**
   * Création d'un espace documentaire (le formulaire affiche lui-même l'erreur éventuelle)
   */
  creerEspace(dto: CreationEspaceForm): Observable<EspaceDocumentaire> {
    return this.http.post<EspaceDocumentaire>(this.baseUrl, dto, { context: sansToastErreur() });
  }

  /**
   * Modification d'un espace documentaire (le formulaire affiche lui-même l'erreur éventuelle)
   */
  modifierEspace(id: string, dto: ModificationEspaceForm): Observable<EspaceDocumentaire> {
    return this.http.put<EspaceDocumentaire>(`${this.baseUrl}/${id}`, dto, {
      context: sansToastErreur(),
    });
  }

  /**
   * Déplacement d'un espace vers un autre parent
   */
  deplacerEspace(id: string, dto: DeplacerEspaceForm): Observable<EspaceDocumentaire> {
    return this.http.patch<EspaceDocumentaire>(`${this.baseUrl}/${id}/deplacer`, dto);
  }

  /**
   * Modification du statut (actif/inactif)
   */
  changerStatut(id: string, statut: StatutEspace): Observable<EspaceDocumentaire> {
    return this.http.patch<EspaceDocumentaire>(`${this.baseUrl}/${id}/statut`, { statut });
  }

  /**
   * Suppression d'un espace
   */
  supprimerEspace(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
