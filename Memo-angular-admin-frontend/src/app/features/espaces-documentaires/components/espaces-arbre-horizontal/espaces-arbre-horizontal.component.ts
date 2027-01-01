import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ConnectedPosition, OverlayModule } from '@angular/cdk/overlay';
import { EspaceDocumentaire } from '../../models/espace-documentaire';
import { Camera, Taille, cadrer, estVisible, reveler, zoomerVers } from '../../utils/camera.util';
import {
  GroupeEcole,
  MARGE_X,
  NoeudEspace,
  PAS_COLONNE,
  RAYON_NOEUD,
  disposerPlan,
  ligneeDe,
} from '../../utils/espaces-arbre.util';

/** Dégradé de Mémo (bleu, violet, rose) étalé sur les six niveaux possibles, éclairci pour le noir. */
const COULEURS_NIVEAUX = ['#2f9bff', '#5b83ff', '#8171ff', '#a866f2', '#d05cca', '#f0559f'];
const PAS_ZOOM = 1.25;
const PAS_CLAVIER = 80;
/** En dessous, un arbre trop grand n'est plus lisible : la vue de départ ne dézoome pas plus. */
const ZOOM_LISIBLE = 0.75;
/** Déplacement au-delà duquel un appui devient un glissement et non plus un clic. */
const SEUIL_GLISSEMENT = 4;
const ESPACEMENT_POINTS = 24;

/** Canevas des espaces : déplacement à la main, zoom vers le curseur, survol d'une lignée. */
@Component({
  selector: 'app-espaces-arbre-horizontal',
  imports: [OverlayModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './espaces-arbre-horizontal.component.html',
  styleUrl: './espaces-arbre-horizontal.component.scss',
})
export class EspacesArbreHorizontalComponent {
  readonly groupes = input.required<GroupeEcole[]>();
  readonly selectionId = input<string | null>(null);
  readonly peutAjouter = input.required<(noeud: NoeudEspace) => boolean>();

  readonly ouvrir = output<EspaceDocumentaire>();
  readonly ajouter = output<EspaceDocumentaire>();
  /** Clic sur le fond du canevas. */
  readonly deselectionner = output<void>();

  private readonly canevas = viewChild.required<ElementRef<HTMLElement>>('canevas');

  readonly rayon = RAYON_NOEUD;
  /** Arrêts du dégradé des liaisons, alignés sur les colonnes de l'arbre. */
  readonly degrade = {
    debut: MARGE_X,
    fin: MARGE_X + (COULEURS_NIVEAUX.length - 1) * PAS_COLONNE,
    arrets: COULEURS_NIVEAUX.map((couleur, i) => ({
      couleur,
      position: i / (COULEURS_NIVEAUX.length - 1),
    })),
  };

  readonly plan = computed(() => disposerPlan(this.groupes()));

  /** Nœud survolé (ou atteint au clavier) dont l'infobulle est affichée. */
  readonly survolId = signal<string | null>(null);
  readonly lignee = computed(() => {
    const id = this.survolId();
    return id ? ligneeDe(this.plan(), id) : null;
  });

  // Caméra
  private readonly taille = signal<Taille>({ largeur: 0, hauteur: 0 });
  private readonly camera = signal<Camera>({ x: 0, y: 0, zoom: 1 });
  readonly anime = signal(false);
  readonly glisse = signal(false);
  readonly pourcentage = computed(() => Math.round(this.camera().zoom * 100));
  readonly transformation = computed(() => {
    const { x, y, zoom } = this.camera();
    return `translate(${x}px, ${y}px) scale(${zoom})`;
  });
  /** Les points suivent le zoom, mais s'espacent quand on s'éloigne pour rester discrets. */
  readonly pasPoints = computed(() => {
    const { zoom } = this.camera();
    return ESPACEMENT_POINTS * zoom * (zoom < 0.4 ? 4 : zoom < 0.8 ? 2 : 1);
  });
  readonly positionPoints = computed(() => `${this.camera().x}px ${this.camera().y}px`);

  private readonly pointeurs = new Map<number, { x: number; y: number }>();
  private depart = { x: 0, y: 0 };
  /** Le dernier appui était un glissement : le clic qui le suit est ignoré. */
  private aGlisse = false;
  private dejaCadre = false;

  readonly positionsInfobulle: ConnectedPosition[] = [
    { originX: 'center', originY: 'top', overlayX: 'center', overlayY: 'bottom', offsetY: -12 },
    { originX: 'center', originY: 'bottom', overlayX: 'center', overlayY: 'top', offsetY: 12 },
  ];

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const observateur = new ResizeObserver(([{ contentRect }]) =>
        this.taille.set({ largeur: contentRect.width, hauteur: contentRect.height }),
      );
      observateur.observe(this.canevas().nativeElement);
      destroyRef.onDestroy(() => observateur.disconnect());
    });

    // Cadrage initial, puis seulement si un filtre ou un rechargement a vidé la zone visible.
    effect(() => {
      const plan = this.plan();
      const taille = this.taille();
      if (!taille.largeur || !plan.noeuds.length) return;
      untracked(() => {
        const visible = plan.noeuds.some(
          (place) => !place.noeud.horsFiltre && estVisible(this.camera(), place, taille),
        );
        if (this.dejaCadre && visible) return;
        this.placerCamera(cadrer(plan, taille, ZOOM_LISIBLE), this.dejaCadre);
        this.dejaCadre = true;
      });
    });

    // L'espace sélectionné reste visible, y compris quand le panneau réduit le canevas.
    effect(() => {
      const id = this.selectionId();
      const taille = this.taille();
      const place = this.plan().noeuds.find((n) => n.noeud.espace.id === id);
      if (place && taille.largeur) untracked(() => this.montrer(place));
    });
  }

  couleurNiveau(noeud: NoeudEspace): string {
    return COULEURS_NIVEAUX[Math.min(noeud.profondeur, COULEURS_NIVEAUX.length) - 1];
  }

  estompe(id: string): boolean {
    const lignee = this.lignee();
    return !!lignee && !lignee.has(id);
  }

  // ----- Caméra -----

  zoomer(sens: 1 | -1): void {
    const { largeur, hauteur } = this.taille();
    this.placerCamera(
      zoomerVers(this.camera(), sens > 0 ? PAS_ZOOM : 1 / PAS_ZOOM, largeur / 2, hauteur / 2),
      true,
    );
  }

  tailleReelle(): void {
    const { largeur, hauteur } = this.taille();
    this.placerCamera(
      zoomerVers(this.camera(), 1 / this.camera().zoom, largeur / 2, hauteur / 2),
      true,
    );
  }

  toutAfficher(): void {
    this.placerCamera(cadrer(this.plan(), this.taille()), true);
  }

  private montrer(place: { x: number; y: number }): void {
    const camera = reveler(this.camera(), place, this.taille(), 90);
    if (camera.x !== this.camera().x || camera.y !== this.camera().y) {
      this.placerCamera(camera, true);
    }
  }

  private placerCamera(camera: Camera, anime: boolean): void {
    // L'infobulle ne suit pas son nœud : on la ferme dès que la vue bouge.
    this.survolId.set(null);
    this.anime.set(anime);
    this.camera.set(camera);
  }

  // ----- Souris, tactile et clavier -----

  molette(event: WheelEvent): void {
    event.preventDefault();
    const { left, top } = this.canevas().nativeElement.getBoundingClientRect();
    // Certaines souris comptent en lignes ; un pincement de pavé tactile envoie de petits pas.
    const delta = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 33 : event.deltaY;
    const facteur = Math.exp(-delta * (event.ctrlKey ? 0.01 : 0.0015));
    this.placerCamera(
      zoomerVers(this.camera(), facteur, event.clientX - left, event.clientY - top),
      false,
    );
  }

  appuyer(event: PointerEvent): void {
    if (event.pointerType === 'mouse' && event.button > 1) return;
    // Le clic central sert aussi à se déplacer, sans le défilement automatique du navigateur.
    if (event.button === 1) event.preventDefault();
    if (!this.pointeurs.size) {
      this.aGlisse = false;
      this.depart = { x: event.clientX, y: event.clientY };
    }
    this.pointeurs.set(event.pointerId, { x: event.clientX, y: event.clientY });
  }

  /** Un doigt ou la souris déplace la vue ; deux doigts la déplacent et la zooment. */
  deplacer(event: PointerEvent): void {
    if (!this.pointeurs.has(event.pointerId)) return;
    const distance = Math.hypot(event.clientX - this.depart.x, event.clientY - this.depart.y);
    if (!this.glisse()) {
      if (distance < SEUIL_GLISSEMENT && this.pointeurs.size < 2) return;
      this.aGlisse = true;
      this.glisse.set(true);
    }
    // Capturer seulement ici laisse un simple clic atteindre le nœud.
    this.canevas().nativeElement.setPointerCapture(event.pointerId);

    const avant = this.geste();
    this.pointeurs.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const apres = this.geste();
    const { left, top } = this.canevas().nativeElement.getBoundingClientRect();
    const camera = this.camera();
    this.placerCamera(
      zoomerVers(
        { ...camera, x: camera.x + apres.x - avant.x, y: camera.y + apres.y - avant.y },
        avant.ecart ? apres.ecart / avant.ecart : 1,
        apres.x - left,
        apres.y - top,
      ),
      false,
    );
  }

  relacher(event: PointerEvent): void {
    this.pointeurs.delete(event.pointerId);
    if (!this.pointeurs.size) this.glisse.set(false);
  }

  /** Centre des pointeurs actifs et distance moyenne à ce centre (0 pour un seul pointeur). */
  private geste(): { x: number; y: number; ecart: number } {
    const points = [...this.pointeurs.values()];
    const moyenne = (valeurs: number[]) => valeurs.reduce((a, b) => a + b, 0) / valeurs.length;
    const x = moyenne(points.map((p) => p.x));
    const y = moyenne(points.map((p) => p.y));
    return { x, y, ecart: moyenne(points.map((p) => Math.hypot(p.x - x, p.y - y))) };
  }

  clavier(event: KeyboardEvent): void {
    // Entrée sur un nœud produit un clic, à ne pas confondre avec la fin d'un glissement.
    this.aGlisse = false;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const { x, y, zoom } = this.camera();
    const deplacements: Record<string, [number, number]> = {
      ArrowLeft: [PAS_CLAVIER, 0],
      ArrowRight: [-PAS_CLAVIER, 0],
      ArrowUp: [0, PAS_CLAVIER],
      ArrowDown: [0, -PAS_CLAVIER],
    };
    const pas = deplacements[event.key];
    if (pas) this.placerCamera({ x: x + pas[0], y: y + pas[1], zoom }, true);
    else if (event.key === '+' || event.key === '=') this.zoomer(1);
    else if (event.key === '-') this.zoomer(-1);
    else if (event.key === '0') this.toutAfficher();
    else return;
    event.preventDefault();
  }

  clicFond(event: MouseEvent): void {
    const surFond = !(event.target as HTMLElement).closest('.noeud, .outils');
    if (surFond && !this.aGlisse && this.selectionId()) this.deselectionner.emit();
  }

  // ----- Nœuds -----

  survoler(id: string): void {
    if (!this.pointeurs.size) this.survolId.set(id);
  }

  quitter(id: string): void {
    this.survolId.update((courant) => (courant === id ? null : courant));
  }

  focus(event: FocusEvent, place: { noeud: NoeudEspace; x: number; y: number }): void {
    // Un clic donne aussi le focus : seule la navigation clavier déplace la vue et ouvre l'infobulle.
    if (!(event.target as HTMLElement).matches(':focus-visible')) return;
    this.montrer(place);
    this.survolId.set(place.noeud.espace.id);
  }

  ouvrirDetails(espace: EspaceDocumentaire): void {
    if (this.aGlisse) return;
    this.survolId.set(null);
    this.ouvrir.emit(espace);
  }

  ajouterSousEspace(espace: EspaceDocumentaire): void {
    if (this.aGlisse) return;
    this.survolId.set(null);
    this.ajouter.emit(espace);
  }
}
