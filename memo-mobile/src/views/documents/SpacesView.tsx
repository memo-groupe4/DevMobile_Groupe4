import { useEffect, useState } from 'react';
import { Switch, View } from 'react-native';
import { useRouter } from 'expo-router';
import AppText from '@/components/AppText';
import { AppButton } from '@/components/Buttons';
import { Card } from '@/components/Cards';
import { BackHeader, Screen } from '@/components/Layout';
import { EmptyState, IconTile, Note } from '@/components/Status';
import { libraryService } from '@/services/library.service';
import { notify } from '@/services/notify.service';
import { getOfflineChoice, setOfflineChoice } from '@/services/settings.service';
import { useStored } from '@/services/store';
import { syncNow } from '@/services/sync.service';
import { C } from '@/theme';
import { formatSize } from '@/utils/format';
import { tr } from '@/i18n';

// Choix des espaces documentaires disponibles hors ligne (consultation uniquement)
export default function SpacesView() {
  const router = useRouter();
  const { data: spaces } = useStored(() => libraryService.spaces(), []);
  const [selected, setSelected] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getOfflineChoice().then((c) => setSelected(c.spaces));
  }, []);

  const total = spaces.filter((s) => selected.includes(s.id)).reduce((sum, s) => sum + s.taille_octets, 0);
  const toggle = (id: string, value: boolean) => setSelected(value ? [...selected, id] : selected.filter((x) => x !== id));

  const save = async () => {
    setSaving(true);
    const choice = await getOfflineChoice();
    // Cocher un espace annule les retraits individuels qu'on y avait faits
    const added = selected.filter((id) => !choice.spaces.includes(id));
    const documents = await libraryService.documents();
    const reset = new Set(documents.filter((d) => added.includes(d.espace_id)).map((d) => d.document_id));
    const removed = choice.spaces.filter((id) => !selected.includes(id));
    for (const d of documents.filter((d) => removed.includes(d.espace_id) && d.horsLigne)) {
      if (!choice.pinned.some((p) => p.document_id === d.document_id)) await libraryService.erase(d.document_id);
    }
    await setOfflineChoice({ ...choice, spaces: selected, excluded: choice.excluded.filter((id) => !reset.has(id)) });
    setSaving(false);
    notify(tr('Vos choix hors ligne sont enregistrés'));
    syncNow();
    router.back();
  };

  return (
    <Screen gap={12} footer={<AppButton title={tr('Enregistrer mes choix · {0}', formatSize(total))} icon="checkmark" disabled={saving} onPress={save} />}>
      <BackHeader title={tr('Espaces documentaires')} subtitle={tr('Choisissez ce qui reste disponible hors ligne')} />
      <Note icon="lock-closed-outline">{tr('Les espaces sont gérés par votre établissement. Vous choisissez seulement lesquels télécharger.')}</Note>
      {spaces.length === 0 ? <EmptyState icon="folder-outline" title={tr('Aucun espace')} description={tr('Aucun espace accessible pour le moment.')} /> : null}
      {spaces.map((e) => (
        <Card key={e.id} row>
          <IconTile icon="folder-outline" bg={C.bleu} color={C.p500} size={46} radius={14} iconSize={22} />
          <View style={{ flex: 1, gap: 2 }}>
            <AppText variant="title">{e.nom}</AppText>
            <AppText variant="caption" color={C.text2}>{tr(e.nb_documents > 1 ? '{0} documents' : '{0} document', e.nb_documents)} · {formatSize(e.taille_octets)}</AppText>
            {e.ecole_nom ? <AppText variant="label" color={C.text3}>{e.ecole_nom}</AppText> : null}
          </View>
          <Switch value={selected.includes(e.id)} onValueChange={(v) => toggle(e.id, v)} trackColor={{ false: C.switchOff, true: C.p500 }} thumbColor={C.white} />
        </Card>
      ))}
    </Screen>
  );
}
