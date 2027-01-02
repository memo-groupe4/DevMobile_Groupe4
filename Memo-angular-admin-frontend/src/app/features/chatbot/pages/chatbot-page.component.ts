import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Dialog } from '@angular/cdk/dialog';
import { Subscription } from 'rxjs';
import { SessionService } from '@core/services/session.service';
import { DateFormatPipe } from '@shared/pipes/date-format.pipe';
import { ConfirmDialogService } from '@shared/ui/confirm-dialog/confirm-dialog.service';
import { ToastService } from '@shared/ui/toast/toast.service';
import { messageApi } from '@shared/utils/error-message.util';
import { SourceModalComponent } from '../components/source-modal/source-modal.component';
import {
  Citation,
  ConversationResume,
  EtapeReponse,
  EtatQuota,
  EvenementFlux,
  MessageChat,
} from '../models/chatbot';
import { ChatbotApiService } from '../services/chatbot-api.service';
import { decouperReponse } from '../utils/reponse.util';

/** Réponse en train d'arriver. */
interface ReponseEnCours {
  question: string;
  messageId: string | null;
  etape: EtapeReponse;
  texte: string;
}

const LONGUEUR_MIN = 3;
const CONVERSATIONS_PAR_PAGE = 20;

/** Chatbot : questions sur les documents autorisés, réponses avec leurs sources, historique. */
@Component({
  selector: 'app-chatbot-page',
  imports: [NgTemplateOutlet, FormsModule, DateFormatPipe],
  templateUrl: './chatbot-page.component.html',
  styleUrl: './chatbot-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatbotPageComponent implements OnInit {
  private readonly api = inject(ChatbotApiService);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);
  private readonly confirmation = inject(ConfirmDialogService);
  private readonly dialog = inject(Dialog);

  private readonly fil = viewChild.required<ElementRef<HTMLElement>>('fil');
  private readonly saisie = viewChild.required<ElementRef<HTMLTextAreaElement>>('saisie');

  protected readonly longueurMax = 1000;
  protected readonly decouper = decouperReponse;
  protected readonly voitHistorique = computed(() =>
    this.session.aPermission('consulter_historique'),
  );

  protected readonly conversations = signal<ConversationResume[]>([]);
  protected readonly totalConversations = signal(0);
  protected readonly historiqueOuvert = signal(false);
  protected readonly conversationId = signal<string | null>(null);
  protected readonly messages = signal<MessageChat[]>([]);
  protected readonly enCours = signal<ReponseEnCours | null>(null);
  protected readonly chargement = signal(false);
  protected readonly brouillon = signal('');
  protected readonly quota = signal<EtatQuota | null>(null);

  protected readonly vide = computed(
    () => !this.chargement() && !this.enCours() && this.messages().length === 0,
  );
  protected readonly peutEnvoyer = computed(
    () =>
      !this.enCours() && !this.chargement() && this.brouillon().trim().length >= LONGUEUR_MIN,
  );
  protected readonly questionsRestantes = computed(() => {
    const q = this.quota();
    return q && !q.exempte && !q.illimite ? q.restantes : null;
  });

  private flux: Subscription | null = null;
  private ouverture: Subscription | null = null;
  /** Le fil suit la réponse, sauf si la personne est remontée pour relire. */
  private suivreLeBas = true;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.flux?.unsubscribe();
      this.ouverture?.unsubscribe();
    });
    afterNextRender(() => this.saisie().nativeElement.focus());
    afterRenderEffect(() => {
      this.messages();
      this.enCours();
      const element = this.fil().nativeElement;
      if (this.suivreLeBas) element.scrollTop = element.scrollHeight;
    });
  }

  ngOnInit(): void {
    this.chargerConversations();
    this.chargerQuota();
  }

  protected surDefilement(): void {
    const { scrollTop, scrollHeight, clientHeight } = this.fil().nativeElement;
    this.suivreLeBas = scrollHeight - scrollTop - clientHeight < 60;
  }

  /** Entrée envoie ; Maj + Entrée va à la ligne. */
  protected surEntree(evenement: Event): void {
    if ((evenement as KeyboardEvent).isComposing) return;
    evenement.preventDefault();
    this.envoyer();
  }

  protected envoyer(texte = this.brouillon()): void {
    const question = texte.trim();
    if (this.enCours() || this.chargement() || question.length < LONGUEUR_MIN) return;

    this.brouillon.set('');
    this.suivreLeBas = true;
    this.enCours.set({ question, messageId: null, etape: 'recherche', texte: '' });
    this.flux = this.api.poser(question, this.conversationId()).subscribe({
      next: (evenement) => this.recevoir(evenement),
      error: (err: unknown) => this.surCoupure(messageApi(err)),
      // Flux terminé sans « fin » ni « erreur » : la connexion a été coupée
      complete: () => this.surCoupure('La connexion a été coupée. Réessayez.'),
    });
  }

  protected arreter(): void {
    const reponse = this.enCours();
    if (!reponse) return;
    this.flux?.unsubscribe();
    if (!reponse.messageId) {
      this.enCours.set(null);
      this.brouillon.set(reponse.question);
      return;
    }
    this.conclure(this.messageLocal(reponse, 'interrompu', 'Réponse interrompue.'));
  }

  protected nouvelleConversation(): void {
    this.quitterConversation();
    this.conversationId.set(null);
    this.messages.set([]);
    this.historiqueOuvert.set(false);
    this.saisie().nativeElement.focus();
  }

  protected ouvrirConversation(id: string): void {
    this.historiqueOuvert.set(false);
    if (id === this.conversationId()) return;
    this.quitterConversation();
    this.conversationId.set(id);
    this.messages.set([]);
    this.suivreLeBas = true;
    this.chargement.set(true);
    this.ouverture = this.api.conversation(id).subscribe({
      next: (c) => {
        this.messages.set(c.messages);
        this.chargement.set(false);
      },
      error: () => {
        this.chargement.set(false);
        this.conversationId.set(null);
      },
    });
  }

  protected async supprimer(conversation: ConversationResume): Promise<void> {
    const confirme = await this.confirmation.ask({
      title: 'Supprimer la conversation',
      message: `« ${conversation.titre} » sera retirée de votre historique.`,
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!confirme) return;
    this.api.supprimer(conversation.id).subscribe({
      next: () => {
        if (this.conversationId() === conversation.id) this.nouvelleConversation();
        this.chargerConversations();
      },
    });
  }

  protected chargerPlus(): void {
    // On redemande depuis le début : l'ordre change à chaque nouvelle question
    this.chargerConversations(this.conversations().length + CONVERSATIONS_PAR_PAGE);
  }

  protected reprendre(question: string): void {
    this.brouillon.set(question);
    this.saisie().nativeElement.focus();
  }

  protected ouvrirSource(citation: Citation): void {
    this.dialog.open(SourceModalComponent, { data: citation });
  }

  protected citationDe(message: MessageChat | null, numero: number | undefined): Citation | null {
    return message?.citations.find((c) => c.numero === numero) ?? null;
  }

  private recevoir(evenement: EvenementFlux): void {
    const reponse = this.enCours();
    if (!reponse) return;
    switch (evenement.type) {
      case 'debut':
        this.conversationId.set(evenement.donnees.conversation_id);
        this.enCours.set({ ...reponse, messageId: evenement.donnees.message_id });
        break;
      case 'etape':
        this.enCours.set({ ...reponse, etape: evenement.donnees.etape });
        break;
      case 'jeton':
        this.enCours.set({ ...reponse, texte: reponse.texte + evenement.donnees.texte });
        break;
      case 'fin':
        this.conclure(evenement.donnees);
        break;
      case 'erreur':
        this.conclure(this.messageLocal(reponse, 'erreur', evenement.donnees.message));
        break;
    }
  }

  private surCoupure(raison: string): void {
    const reponse = this.enCours();
    if (!reponse) return;
    if (!reponse.messageId) {
      // La question n'a pas été enregistrée : on la rend à la personne
      this.enCours.set(null);
      this.brouillon.set(reponse.question);
      this.toast.error(raison);
      return;
    }
    this.conclure(this.messageLocal(reponse, reponse.texte ? 'interrompu' : 'erreur', raison));
  }

  private conclure(message: MessageChat): void {
    this.messages.update((liste) => [...liste, message]);
    this.enCours.set(null);
    this.chargerConversations(Math.max(this.conversations().length, CONVERSATIONS_PAR_PAGE));
    this.chargerQuota();
  }

  private messageLocal(
    reponse: ReponseEnCours,
    statut: 'interrompu' | 'erreur',
    erreur: string,
  ): MessageChat {
    return {
      id: reponse.messageId ?? crypto.randomUUID(),
      conversation_id: this.conversationId() ?? '',
      question: reponse.question,
      reponse: reponse.texte || null,
      statut,
      incomplet: statut === 'interrompu',
      citations: [],
      erreur,
      avertissement: null,
      cree_a: new Date().toISOString(),
    };
  }

  private quitterConversation(): void {
    this.flux?.unsubscribe();
    this.ouverture?.unsubscribe();
    this.enCours.set(null);
    this.chargement.set(false);
  }

  private chargerConversations(nombre = CONVERSATIONS_PAR_PAGE): void {
    if (!this.voitHistorique()) return;
    this.api.conversations(1, Math.min(nombre, 100)).subscribe({
      next: (res) => {
        this.conversations.set(res.data);
        this.totalConversations.set(res.total);
      },
    });
  }

  private chargerQuota(): void {
    this.api.quota().subscribe({
      next: (q) => this.quota.set(q),
      error: () => this.quota.set(null),
    });
  }
}
