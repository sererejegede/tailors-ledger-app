import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { database } from '@/db';
import { Alert } from '@/lib/alert';
import { sharedSetLinkText, sharedSetMessage, type SharedSet } from '@/lib/sharedSet';
import { shareText } from '@/lib/shareText';
import { toSharedSet } from '@/repositories/sharedSets';
import { colors, space } from '@/theme/tokens';
import { BottomBar, Button, ScreenHeader } from '@/components/ui';
import { SharedSetCard } from '@/components/SharedSetCard';
import { useSnackbar } from '@/components/Snackbar';
import type { RootStackParamList } from '@/navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'ShareSet'>;

/**
 * One set as it will be sent (spec §9b): *Share link* for a tailor with the app, *As a
 * message* for anyone. The set travels inside the text, so this works offline.
 */
export default function ShareSetScreen({ route }: Props) {
  const { setId } = route.params;
  const [set, setSet] = useState<SharedSet | null>(null);
  const { showSnackbar } = useSnackbar();

  useFocusEffect(
    useCallback(() => {
      toSharedSet(database, setId).then(setSet);
    }, [setId]),
  );

  const share = async (text: string, copied: string) => {
    try {
      if ((await shareText(text, 'Share set')) === 'copied') showSnackbar({ message: copied, aboveBar: true });
    } catch (e) {
      Alert.alert('Could not share', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Share set" />
      {set ? (
        <>
          <ScrollView contentContainerStyle={styles.content}>
            <SharedSetCard set={set} showClient />
          </ScrollView>
          <BottomBar>
            <Button
              label="As a message"
              onPress={() => share(sharedSetMessage(set), 'Message copied. Paste it in a chat.')}
            />
            <Button
              kind="primary"
              label="Share link"
              onPress={() => share(sharedSetLinkText(set), 'Link copied. Paste it in a chat.')}
            />
          </BottomBar>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xl },
});
