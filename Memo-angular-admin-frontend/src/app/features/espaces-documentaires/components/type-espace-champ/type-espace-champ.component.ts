import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { TypeEspace } from '../../models/espace-documentaire';
import { EspacesDocumentairesApiService } from '../../services/espaces-documentaires-api.service';
import { normaliser } from '../../utils/espaces-arbre.util';

/** Couleurs données tour à tour aux nouveaux types, pour les distinguer dans la liste. */
const COULEURS = ['#3b82f6', '#10b981', '#8b5cf6', '#f97316', '#06b6d4', '#ec4899', '#ca8a04'];

/**
 * Champ libre « Type d'espace » : propose les types déjà enregistrés pour l'école et permet
 * d'ajouter au catalogue un nom encore inconnu.
 */
@Component({
  selector: 'app-type-espace-champ',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './type-espace-champ.component.html',
  styleUrl: './type-espace-champ.component.scss',
})
export class TypeEspaceChampComponent {
  private readonly api = inject(EspacesDocumentairesApiService);

  readonly ecoleId = input.required<string>();
  readonly typeInitial = input<{ id: string; nom: string } | null>(null);

  /** Identifiant du type correspondant au texte, `null` si le champ est vide ou inconnu. */
  readonly typeChange = output<string | null>();
  /** Le texte ne correspond à aucun type : il faut l'ajouter, le corriger ou le vider. */
  readonly enAttenteChange = output<boolean>();

  readonly texte = signal('');
  readonly ouvert = signal(false);
  readonly indexActif = signal(-1);
  readonly ajoutEnCours = signal(false);
  /** `null` tant que le catalogue de l'école n'est pas chargé. */
  private readonly types = signal<TypeEspace[] | null>(null);

  readonly typeReconnu = computed<{ id: string; nom: string } | null>(() => {
    const nom = normaliser(this.texte());
    const initial = this.typeInitial();
    // En attendant le catalogue, le type déjà enregistré reste valable.
    const connus = this.types() ?? (initial ? [initial] : []);
    const homonymes = connus.filter((type) => normaliser(type.nom) === nom);
    return homonymes.find((type) => type.id === initial?.id) ?? homonymes[0] ?? null;
  });

  readonly suggestions = computed(() => {
    const types = this.types() ?? [];
    // Un type déjà choisi ne doit pas masquer les autres propositions.
    if (this.typeReconnu()) return types;
    const nom = normaliser(this.texte());
    return types.filter((type) => normaliser(type.nom).includes(nom));
  });

  readonly enAttente = computed(() => !!this.texte().trim() && !this.typeReconnu());
  readonly peutAjouter = computed(() => this.enAttente() && this.types() !== null);

  constructor() {
    effect(() => this.texte.set(this.typeInitial()?.nom ?? ''));
    effect((onCleanup) => {
      const ecoleId = this.ecoleId();
      this.types.set(null);
      if (!ecoleId) return;
      const chargement = this.api
        .getTypes(ecoleId)
        .subscribe({ next: (types) => this.types.set(types) });
      onCleanup(() => chargement.unsubscribe());
    });
    effect(() => this.typeChange.emit(this.typeReconnu()?.id ?? null));
    effect(() => this.enAttenteChange.emit(this.enAttente()));
  }

  saisir(texte: string): void {
    this.texte.set(texte);
    this.indexActif.set(-1);
    this.ouvert.set(true);
  }

  choisir(type: TypeEspace): void {
    this.texte.set(type.nom);
    this.fermer();
  }

  fermer(): void {
    this.ouvert.set(false);
    this.indexActif.set(-1);
  }

  clavier(event: KeyboardEvent): void {
    const suggestions = this.suggestions();
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.ouvert.set(true);
      if (!suggestions.length) return;
      const pas = event.key === 'ArrowDown' ? 1 : -1;
      this.indexActif.update((i) =>
        i < 0 && pas < 0
          ? suggestions.length - 1
          : (i + pas + suggestions.length) % suggestions.length,
      );
    } else if (event.key === 'Enter') {
      // Entrée agit sur le type et ne doit pas envoyer le formulaire.
      const type = this.ouvert() ? suggestions[this.indexActif()] : undefined;
      if (type || this.peutAjouter()) event.preventDefault();
      if (type) this.choisir(type);
      else if (this.peutAjouter()) this.ajouter();
    } else if (event.key === 'Escape' && this.ouvert()) {
      // Ferme les suggestions sans fermer la fenêtre.
      event.stopPropagation();
      this.fermer();
    }
  }

  ajouter(): void {
    if (this.ajoutEnCours()) return;
    const ecoleId = this.ecoleId();
    const couleur = COULEURS[(this.types()?.length ?? 0) % COULEURS.length];
    this.fermer();
    this.ajoutEnCours.set(true);
    this.api.creerType({ nom: this.texte().trim(), ecole_id: ecoleId, couleur }).subscribe({
      next: (type) => {
        this.ajoutEnCours.set(false);
        // L'école a pu être changée pendant l'enregistrement.
        if (ecoleId === this.ecoleId()) this.types.update((types) => [...(types ?? []), type]);
      },
      error: () => this.ajoutEnCours.set(false),
    });
  }
}
