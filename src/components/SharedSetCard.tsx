import { StyleSheet, Text, View } from 'react-native';
import { sharedSetSummary, type SharedSet } from '@/lib/sharedSet';
import { formatInches } from '@/lib/units';
import { colors, fontSizes, radius, space } from '@/theme/tokens';
import { fonts, valueText } from '@/theme/typography';

type Props = {
  set: SharedSet;
  /** The client's name at the top. */
  showClient?: boolean;
};

/** A shared set exactly as it's sent: its label and date, every measured item, and the note. */
export function SharedSetCard({ set, showClient }: Props) {
  return (
    <View style={styles.card}>
      {showClient ? <Text style={styles.client}>{set.clientName}</Text> : null}
      <Text style={styles.summary}>{sharedSetSummary(set)}</Text>
      {set.items.map((item, i) => (
        <View key={i} style={styles.item}>
          <Text style={styles.key} numberOfLines={1}>
            {item.key}
          </Text>
          <Text style={styles.value}>{formatInches(item.value)}</Text>
        </View>
      ))}
      {set.note ? (
        <Text style={styles.note}>
          <Text style={styles.noteLabel}>Note: </Text>
          {set.note}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
    paddingBottom: space.sm,
  },
  client: { fontFamily: fonts.titleSemi, fontSize: fontSizes.xl, color: colors.text },
  summary: {
    fontFamily: fonts.body,
    fontSize: fontSizes.sm,
    color: colors.muted,
    marginTop: 2,
    marginBottom: space.sm,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 38,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  key: { flex: 1, fontFamily: fonts.medium, fontSize: fontSizes.base, color: colors.text },
  value: { ...valueText, fontSize: fontSizes.base, color: colors.text },
  note: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: space.md,
    paddingBottom: space.sm,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    color: colors.text,
  },
  noteLabel: { color: colors.muted },
});
