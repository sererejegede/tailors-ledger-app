import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '@/components/jobs/BottomSheet';
import { Button, Field } from '@/components/ui';
import { matchClients, saveToFor, setCountLabel, type ClientOption, type SaveTo } from '@/lib/importSet';
import { colors, fontSizes, space } from '@/theme/tokens';
import { fonts } from '@/theme/typography';
import CheckIcon from '@/assets/icons/check.svg';

type Props = {
  clients: ClientOption[];
  current: SaveTo;
  /** The name the set was sent with, offered as a new client until another is typed. */
  sentName: string;
  onClose: () => void;
  onChoose: (to: SaveTo) => void;
};

const ROW = 56;

/**
 * *Change* on Import set (B3): typing narrows the clients, tapping one picks them, and the
 * button makes a new client with the typed name. Mount it to open it.
 */
export function ClientPickerSheet({ clients, current, sentName, onClose, onChoose }: Props) {
  const [term, setTerm] = useState('');
  const matches = matchClients(clients, term);
  // Names are unique, so there's no button for a name that's already a client.
  const added = saveToFor(term.trim() || sentName, clients);
  const currentId = 'client' in current ? current.client.id : null;

  return (
    <BottomSheet onClose={onClose}>
      <Text style={styles.title} accessibilityRole="header">
        Save to
      </Text>
      <View style={styles.field}>
        <Field
          label="Client’s name"
          value={term}
          onChangeText={setTerm}
          placeholder="Search, or type a new name"
          autoFocus
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="done"
        />
      </View>
      {matches.length > 0 ? (
        <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
          {matches.map((client, i) => (
            <Pressable
              key={client.id}
              onPress={() => onChoose({ client })}
              style={({ pressed }) => [
                styles.row,
                i === matches.length - 1 && styles.last,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: client.id === currentId }}
              accessibilityLabel={`${client.name}, ${setCountLabel(client.setCount)}`}
            >
              <View style={styles.main}>
                <Text style={styles.name} numberOfLines={1}>
                  {client.name}
                </Text>
                <Text style={styles.count}>{setCountLabel(client.setCount)}</Text>
              </View>
              {client.id === currentId ? <CheckIcon width={22} height={22} color={colors.accent} /> : null}
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      {'newName' in added ? (
        <View style={styles.actions}>
          <Button label={`Add “${added.newName}” as a new client`} onPress={() => onChoose(added)} />
        </View>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.titleSemi, fontSize: 22, color: colors.text },
  // Field brings its own top margin for forms; the sheet's gap already spaces it.
  field: { marginTop: -14 },
  // Four rows at most, so the field stays on screen above the keyboard.
  list: { maxHeight: ROW * 4, flexGrow: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: ROW,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  last: { borderBottomWidth: 0 },
  pressed: { opacity: 0.6 },
  main: { flex: 1, minWidth: 0 },
  name: { fontFamily: fonts.semibold, fontSize: fontSizes.base, color: colors.text },
  count: { fontFamily: fonts.body, fontSize: fontSizes.sm, color: colors.muted },
  actions: { flexDirection: 'row' },
});
