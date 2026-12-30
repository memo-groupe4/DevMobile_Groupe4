import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import AppText from './AppText';
import Icon from './Icon';
import { IconButton } from './Buttons';
import { C, FONT, SHADOW, themed } from '@/theme';
import { tr } from '@/i18n';

type SearchProps = {
  placeholder: string;
  value?: string;
  onChangeText?: (t: string) => void;
  onSubmit?: () => void;
  onPress?: () => void;
  withSend?: boolean;
  autoFocus?: boolean;
};

// Barre de recherche (ou champ de question avec bouton d'envoi)
export function SearchBar({ placeholder, value, onChangeText, onSubmit, onPress, withSend, autoFocus }: SearchProps) {
  const field = (
    <View style={[styles.search, withSend && { paddingRight: 5 }]}>
      <Icon name="search-outline" size={22} color={C.text2} />
      {onPress ? (
        <AppText style={styles.flex} color={C.text3} numberOfLines={1}>{placeholder}</AppText>
      ) : (
        <TextInput
          style={styles.input}
          placeholder={placeholder}
          placeholderTextColor={C.text3}
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={onSubmit}
          returnKeyType={withSend ? 'send' : 'search'}
          autoFocus={autoFocus}
        />
      )}
      {withSend ? <IconButton icon="send" variant="primary" onPress={onSubmit ?? onPress} /> : null}
    </View>
  );
  return onPress ? <Pressable onPress={onPress}>{field}</Pressable> : field;
}

type FieldProps = {
  value: string;
  onChangeText: (t: string) => void;
  placeholder: string;
  secure?: boolean;
  email?: boolean;
  onSubmit?: () => void;
};

// Champ de formulaire (connexion, titre d'un document)
export function TextField({ value, onChangeText, placeholder, secure, email, onSubmit }: FieldProps) {
  return (
    <View style={styles.field}>
      <TextInput
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor={C.text3}
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={secure}
        keyboardType={email ? 'email-address' : 'default'}
        autoCapitalize={email || secure ? 'none' : 'sentences'}
        autoCorrect={!email && !secure}
        onSubmitEditing={onSubmit}
      />
    </View>
  );
}

type ChatInputProps = {
  value: string;
  onChangeText: (t: string) => void;
  onSend: () => void;
  offline?: boolean;
  /** Fourni pendant la rédaction : le bouton d'envoi devient « arrêter ». */
  onStop?: () => void;
};

// Zone de saisie de la conversation
export function ChatInput({ value, onChangeText, onSend, offline, onStop }: ChatInputProps) {
  return (
    <View style={styles.chat}>
      {offline ? <Icon name="cloud-offline-outline" size={20} color={C.warningInk} /> : null}
      <TextInput
        style={[styles.input, { maxHeight: 96 }]}
        placeholder={offline ? tr('Votre question sera envoyée à la reconnexion') : tr('Posez votre question…')}
        placeholderTextColor={offline ? C.text2 : C.text3}
        value={value}
        onChangeText={onChangeText}
        multiline
        maxLength={1000}
      />
      {onStop ? (
        <IconButton icon="stop" variant="soft" onPress={onStop} />
      ) : (
        <IconButton icon={offline ? 'file-tray-outline' : 'send'} variant={offline ? 'soft' : 'primary'} onPress={onSend} />
      )}
    </View>
  );
}

export function TextArea({ value, onChangeText, placeholder }: { value: string; onChangeText: (t: string) => void; placeholder: string }) {
  return (
    <View style={styles.area}>
      <TextInput
        style={[styles.input, { textAlignVertical: 'top', minHeight: 70 }]}
        placeholder={placeholder}
        placeholderTextColor={C.text3}
        value={value}
        onChangeText={onChangeText}
        multiline
        maxLength={500}
      />
      <AppText variant="label" color={C.text3} style={{ alignSelf: 'flex-end' }}>{value.length} / 500</AppText>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  flex: { flex: 1 },
  search: {
    height: 58, borderRadius: 100, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, boxShadow: SHADOW.card,
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 20, paddingRight: 20
  },
  input: { flex: 1, fontFamily: FONT.regular, fontSize: 15, color: C.text, paddingVertical: 8 },
  chat: {
    borderRadius: 30, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, boxShadow: SHADOW.card,
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 18, paddingRight: 5, paddingVertical: 5
  },
  field: {
    height: 52, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border,
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, alignSelf: 'stretch'
  },
  area: { borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, padding: 14, gap: 8 }
}));
