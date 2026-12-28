import { View } from 'react-native';
import AppText from '@/components/AppText';
import { Card } from '@/components/Cards';
import { BackHeader, PageTitle, Screen, SectionLabel } from '@/components/Layout';
import { EmptyState, IconTile, Note } from '@/components/Status';
import { roleLabel, useProfile } from '@/services/auth.service';
import { libraryService } from '@/services/library.service';
import { useStored } from '@/services/store';
import { C } from '@/theme';

// Écoles et espaces auxquels la personne est rattachée. Le serveur cherche dans TOUS les espaces
// autorisés : il n'y a pas d'« espace actif » à choisir.
export default function WorkspaceView() {
  const { profile } = useProfile();
  const { data: spaces } = useStored(() => libraryService.spaces(), []);
  const schools = [...new Set(spaces.map((s) => s.ecole_nom ?? 'École'))];

  return (
    <Screen gap={14}>
      <BackHeader title="Mes écoles et espaces" />
      <PageTitle small title="Votre périmètre" subtitle={`Rôle : ${roleLabel(profile)}. Mémo répond uniquement avec les documents de ces espaces.`} />
      {spaces.length === 0 ? (
        <EmptyState icon="business-outline" title="Aucun espace" description="Aucun espace documentaire ne vous est encore attribué." />
      ) : null}
      {schools.map((school) => (
        <View key={school} style={{ gap: 10 }}>
          <SectionLabel>{school}</SectionLabel>
          {spaces.filter((s) => (s.ecole_nom ?? 'École') === school).map((s) => (
            <Card key={s.id} row>
              <IconTile icon="folder-outline" size={42} radius={12} iconSize={20} />
              <View style={{ flex: 1 }}>
                <AppText variant="title">{s.nom}</AppText>
                <AppText variant="caption" color={C.text2}>{s.nb_documents} document{s.nb_documents > 1 ? 's' : ''}</AppText>
              </View>
            </Card>
          ))}
        </View>
      ))}
      <Note>Vos rôles et vos espaces sont attribués par votre établissement.</Note>
    </Screen>
  );
}
