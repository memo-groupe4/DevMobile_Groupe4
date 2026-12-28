import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import AppText from './AppText';
import Icon, { type IconName } from './Icon';
import type { Citation, Message } from '@/api/types';
import { formatTime } from '@/utils/format';
import { C, SHADOW, themed } from '@/theme';
import { tx, tr } from '@/i18n';

export function UserBubble({ text }: { text: string }) {
  return (
    <View style={styles.userRow}>
      <View style={styles.user}>
        <AppText color={C.white}>{text}</AppText>
      </View>
    </View>
  );
}

function Author({ heure }: { heure: string }) {
  return (
    <View style={styles.author}>
      <View style={styles.avatar}>
        <Image source={require('../../assets/images/logo.png')} style={{ width: 18, height: 14 }} contentFit="contain" />
      </View>
      <AppText variant="captionM">Mémo</AppText>
      <AppText variant="label" color={C.text3}>{heure}</AppText>
    </View>
  );
}

// Texte de la réponse avec les marqueurs de citation [1], [2] mis en évidence
function AnswerText({ text }: { text: string }) {
  const parts = text.split(/(\[\d+\])/g);
  return (
    <AppText>
      {parts.map((p, i) =>
        /^\[\d+\]$/.test(p) ? <AppText key={i} variant="title" color={C.p500}>{p}</AppText> : p
      )}
    </AppText>
  );
}

export function ReferenceChip({ reference, onPress }: { reference: Citation; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, !reference.disponible && { opacity: 0.55 }]}>
      <View style={styles.marker}><AppText variant="label" color={C.pInk}>{reference.numero}</AppText></View>
      <AppText variant="label" color={C.pInk} numberOfLines={1} style={{ maxWidth: 220 }}>
        {reference.titre_document}{reference.page ? ` · p. ${reference.page}` : ''}
      </AppText>
    </Pressable>
  );
}

type Actions = { onCopy: () => void; onSave: () => void; onShare: () => void; onReport: () => void };

function ActionIcon({ icon, onPress, label }: { icon: IconName; onPress: () => void; label: string }) {
  return (
    <Pressable onPress={onPress} hitSlop={6} style={styles.action} accessibilityLabel={label} accessibilityRole="button">
      <Icon name={icon} size={20} color={C.text2} />
    </Pressable>
  );
}

type AssistantProps = { message: Message; saved: boolean; showExcerpts: boolean; onReference: (r: Citation) => void } & Actions;

export function AssistantBubble({ message, saved, showExcerpts, onReference, onCopy, onSave, onShare, onReport }: AssistantProps) {
  return (
    <View style={{ gap: 8, maxWidth: 330 }}>
      <Author heure={formatTime(message.termine_a ?? message.cree_a)} />
      <View style={styles.bubble}>
        <AnswerText text={tx(message.reponse ?? '')} />
        {message.incomplet ? <AppText variant="label" color={C.warningInk}>{tr('Réponse interrompue · texte incomplet')}</AppText> : null}
        {message.citations.length ? (
          <View style={{ gap: 8 }}>
            <AppText variant="micro" color={C.text3}>SOURCES</AppText>
            <View style={styles.wrap}>
              {message.citations.map((r) => <ReferenceChip key={r.numero} reference={r} onPress={() => onReference(r)} />)}
            </View>
            {showExcerpts ? message.citations.map((r) => (
              <AppText key={r.numero} variant="caption" color={C.text2} numberOfLines={3}>
                [{r.numero}] {r.extrait ?? tr('Source non disponible')}
              </AppText>
            )) : null}
          </View>
        ) : null}
        {message.avertissement ? <AppText variant="label" color={C.warningInk}>{message.avertissement}</AppText> : null}
        <View style={styles.divider} />
        <View style={styles.actions}>
          <ActionIcon icon="copy-outline" label={tr('Copier')} onPress={onCopy} />
          <ActionIcon icon={saved ? 'bookmark' : 'bookmark-outline'} label={tr('Enregistrer')} onPress={onSave} />
          <ActionIcon icon="share-social-outline" label={tr('Partager')} onPress={onShare} />
          <View style={{ flex: 1 }} />
          <ActionIcon icon="flag-outline" label={tr('Signaler')} onPress={onReport} />
        </View>
      </View>
    </View>
  );
}

/** Réponse en cours : l'étape, puis le texte reçu au fil de l'eau. */
export function TypingBubble({ stage, text }: { stage: 'recherche' | 'redaction'; text: string }) {
  return (
    <View style={{ gap: 8, maxWidth: 330 }}>
      <Author heure="" />
      {text ? (
        <View style={styles.bubble}><AnswerText text={text} /></View>
      ) : (
        <View style={[styles.bubble, styles.typing]}>
          <View style={[styles.dot, { opacity: 1 }]} />
          <View style={[styles.dot, { opacity: 0.6 }]} />
          <View style={[styles.dot, { opacity: 0.3 }]} />
          <AppText variant="caption" color={C.text2}>
            {stage === 'redaction' ? tr('Rédaction de la réponse…') : tr('Recherche dans vos documents…')}
          </AppText>
        </View>
      )}
    </View>
  );
}

// Réponse sans preuve suffisante, refus de quota ou échec
export function NoticeBubble({ title, message, children }: { title: string; message: Message; children?: ReactNode }) {
  return (
    <View style={{ gap: 8, maxWidth: 330 }}>
      <Author heure={formatTime(message.cree_a)} />
      <View style={[styles.bubble, { backgroundColor: C.warningSoft, borderColor: C.warningLine }]}>
        <View style={styles.author}>
          <Icon name="warning-outline" size={18} color={C.warningInk} />
          <AppText variant="captionM" color={C.warningInk}>{title}</AppText>
        </View>
        <AppText>{tx(message.reponse ?? message.erreur ?? '')}</AppText>
        {children ? <View style={styles.wrap}>{children}</View> : null}
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  userRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  user: { backgroundColor: C.p500, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 20, borderBottomRightRadius: 6, maxWidth: '80%' },
  author: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  bubble: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 20, borderTopLeftRadius: 6, padding: 16, gap: 12, boxShadow: SHADOW.soft },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5, paddingLeft: 5, paddingRight: 12, borderRadius: 100, backgroundColor: C.p50, borderWidth: 1, borderColor: C.p100 },
  marker: { width: 20, height: 20, borderRadius: 6, backgroundColor: C.p100, alignItems: 'center', justifyContent: 'center' },
  divider: { height: 1, backgroundColor: C.border },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  action: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  typing: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 14, alignSelf: 'flex-start' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.p500 }
}));
