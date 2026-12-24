import type { ComponentType } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { SvgProps } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { colors, space } from '@/theme/tokens';
import { fonts } from '@/theme/typography';
import BackIcon from '@/assets/icons/arrow-narrow-left.svg';
import EditIcon from '@/assets/icons/edit-02.svg';

type Props = {
  title: string;
  /** Defaults to going back one screen. */
  onBack?: () => void;
  /** Makes the title tappable, with a small pencil after it (e.g. to rename a client). */
  onTitlePress?: () => void;
  /** Read out for the tappable title. Defaults to "<title>. Edit". */
  titleActionLabel?: string;
  /** An icon at the top right. Only Set detail has one (*Share*); other actions go in the `BottomBar`. */
  action?: { Icon: ComponentType<SvgProps>; label: string; onPress: () => void };
};

/**
 * The header for every screen that isn't a tab: Back and the title. The screen's actions
 * live in its `BottomBar`, apart from Set detail's share icon. Draws under the status bar,
 * so the route hides the navigator's own header.
 */
export function ScreenHeader({ title, onBack, onTitlePress, titleActionLabel, action }: Props) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  return (
    <View style={[styles.header, { paddingTop: insets.top + space.sm }]}>
      <Pressable
        onPress={onBack ?? (() => navigation.goBack())}
        style={styles.icon}
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <BackIcon width={24} height={24} color={colors.accent} />
      </Pressable>
      {onTitlePress ? (
        <Pressable
          onPress={onTitlePress}
          style={({ pressed }) => [styles.titleTap, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={titleActionLabel ?? `${title}. Edit`}
        >
          <Text style={styles.titleShrink} numberOfLines={1}>
            {title}
          </Text>
          <EditIcon width={18} height={18} color={colors.muted} />
        </Pressable>
      ) : (
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
      )}
      {action ? (
        <Pressable
          onPress={action.onPress}
          style={({ pressed }) => [styles.icon, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={action.label}
        >
          <action.Icon width={24} height={24} color={colors.accent} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** A tab screen's big title (Clients, Jobs, Settings). */
export function TabTitle({ title }: { title: string }) {
  const insets = useSafeAreaInsets();
  return (
    <Text style={[styles.big, { paddingTop: insets.top + space.xl }]} accessibilityRole="header">
      {title}
    </Text>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingLeft: space.xs,
    paddingRight: space.sm,
    paddingBottom: space.xs,
    backgroundColor: colors.bg,
  },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: fonts.titleSemi, fontSize: 22, color: colors.text },
  titleTap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 },
  // No `flex` here: on web `flex: 0` sets a zero base width and the name vanishes.
  titleShrink: { flexShrink: 1, fontFamily: fonts.titleSemi, fontSize: 22, color: colors.text },
  pressed: { opacity: 0.6 },
  big: {
    fontFamily: fonts.title,
    fontSize: 32,
    color: colors.text,
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
    backgroundColor: colors.bg,
  },
});
