import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, space, fontSizes } from '@/theme/tokens';
import { fonts } from '@/theme/typography';
import { Portal } from '@/components/OverlayHost';
import { BOTTOM_BAR_HEIGHT } from '@/components/ui/BottomBar';

/**
 * A transient bottom snackbar with an optional action — used for undo on a deleted template
 * item and the short "Saved" after a save. It rises into place and auto-dismisses; tapping the action runs it and dismisses immediately. Provider + Portal
 * mirror OverlayHost so a single bar renders above the navigator. Must be mounted inside
 * OverlayHostProvider (it uses Portal).
 */
type SnackOptions = {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Auto-dismiss delay in ms (default 4000). */
  duration?: number;
  /** Sit above the screen's `BottomBar`, so its buttons can still be tapped. */
  aboveBar?: boolean;
};

type SnackApi = { showSnackbar: (opts: SnackOptions) => void };

const SnackbarContext = createContext<SnackApi>({ showSnackbar: () => {} });

export const useSnackbar = (): SnackApi => useContext(SnackbarContext);

/** Long enough to read one word; short enough not to sit over the next screen's actions. */
const SAVED_MS = 1500;

/** A short "Saved" once a save has gone through (a set, a re-measure, one item). */
export function useShowSaved(): () => void {
  const { showSnackbar } = useSnackbar();
  return useCallback(() => showSnackbar({ message: 'Saved', duration: SAVED_MS }), [showSnackbar]);
}

type Current = SnackOptions & { key: number };

export function SnackbarProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState<Current | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);

  const clearTimer = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const dismiss = useCallback(() => {
    clearTimer();
    setCurrent(null);
  }, [clearTimer]);

  const showSnackbar = useCallback(
    (opts: SnackOptions) => {
      clearTimer();
      const key = ++seq.current;
      setCurrent({ ...opts, key });
      timer.current = setTimeout(() => {
        // Only clear if this is still the same snack (a newer one may have replaced it).
        setCurrent((c) => (c?.key === key ? null : c));
      }, opts.duration ?? 4000);
    },
    [clearTimer],
  );

  useEffect(() => clearTimer, [clearTimer]);

  const api = useMemo(() => ({ showSnackbar }), [showSnackbar]);

  return (
    <SnackbarContext.Provider value={api}>
      {children}
      {current ? (
        <Portal>
          <View
            style={[styles.wrap, { paddingBottom: insets.bottom + space.md + (current.aboveBar ? BOTTOM_BAR_HEIGHT : 0) }]}
            pointerEvents="box-none"
          >
            <Animated.View key={current.key} entering={FadeInDown.duration(160)} style={styles.bar}>
              <Text style={styles.message} numberOfLines={2}>
                {current.message}
              </Text>
              {current.actionLabel ? (
                <Pressable
                  hitSlop={8}
                  onPress={() => {
                    current.onAction?.();
                    dismiss();
                  }}
                >
                  <Text style={styles.action}>{current.actionLabel}</Text>
                </Pressable>
              ) : null}
            </Animated.View>
          </View>
        </Portal>
      ) : null}
    </SnackbarContext.Provider>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: space.lg,
    alignItems: 'center',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    alignSelf: 'stretch',
    backgroundColor: colors.text,
    borderRadius: radius.card,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  message: { flex: 1, fontFamily: fonts.medium, fontSize: fontSizes.sm, color: colors.bg },
  action: { fontFamily: fonts.bold, fontSize: fontSizes.sm, color: colors.accentTint },
});
