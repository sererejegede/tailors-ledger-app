import { useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View, type TextStyle } from 'react-native';
import { BottomSheet } from '@/components/jobs/BottomSheet';
import { Button } from '@/components/ui';
import { pasteRefusal } from '@/lib/importSet';
import { readSharedSet, sharedSetData } from '@/lib/sharedSet';
import { colors, fontSizes, radius, space } from '@/theme/tokens';
import { fonts } from '@/theme/typography';

type Props = {
  onClose: () => void;
  /** The pasted set, as Import set's `data`. */
  onRead: (data: string) => void;
};

/**
 * *Import set* from the Clients + menu (C2): paste the link or the message. It's read in
 * full or refused with the text left in place, so a bad line can be fixed there. Mount it
 * to open it.
 */
export function PasteSheet({ onClose, onRead }: Props) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const read = readSharedSet(text);
    if (read.ok) onRead(sharedSetData(read.set));
    else setError(pasteRefusal(read));
  };

  return (
    <BottomSheet onClose={onClose}>
      <Text style={styles.title} accessibilityRole="header">
        Import set
      </Text>
      <Text style={styles.hint}>Paste the link or the message you were sent.</Text>
      <TextInput
        style={[styles.input, error ? styles.inputError : null]}
        value={text}
        onChangeText={(next) => {
          setText(next);
          setError(null);
        }}
        placeholder="Press and hold here, then Paste"
        placeholderTextColor={colors.faint}
        autoFocus
        multiline
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel="The link or message"
      />
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button kind="primary" label="Continue" onPress={submit} disabled={!text.trim()} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.titleSemi, fontSize: 22, color: colors.text },
  hint: { fontFamily: fonts.body, fontSize: fontSizes.sm, lineHeight: 20, color: colors.muted, marginTop: -space.xs },
  // A fixed height: a long message scrolls inside instead of pushing the sheet off the screen.
  input: {
    height: 176,
    paddingHorizontal: 14,
    paddingVertical: space.md,
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    textAlignVertical: 'top',
    fontFamily: fonts.body,
    fontSize: fontSizes.base,
    lineHeight: 22,
    color: colors.text,
    // The border already shows focus (see Field).
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null),
  },
  inputError: { borderColor: colors.danger },
  error: { fontFamily: fonts.body, fontSize: fontSizes.sm, lineHeight: 20, color: colors.danger, marginTop: -space.xs },
  actions: { flexDirection: 'row', marginTop: space.xs },
});
