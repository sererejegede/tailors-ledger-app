import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { database } from '@/db';
import { Alert } from '@/lib/alert';
import { copyText, isIosSafariTab } from '@/lib/browser';
import { linkRefusal, saveToFor, saveToLine, type ClientOption, type SaveTo } from '@/lib/importSet';
import { readSharedSetData, sharedSetUrl, type SharedSet } from '@/lib/sharedSet';
import { DuplicateClientNameError } from '@/repositories/clients';
import { clientOptions, findSameSet, importSharedSet, type ExistingSet } from '@/repositories/sharedSets';
import { colors, fontSizes, radius, space } from '@/theme/tokens';
import { fonts } from '@/theme/typography';
import { BottomBar, Button, ScreenHeader, SectionLabel, TextAction } from '@/components/ui';
import { SharedSetCard } from '@/components/SharedSetCard';
import { useSnackbar } from '@/components/Snackbar';
import type { RootStackParamList } from '@/navigation/types';
import { ClientPickerSheet } from './ClientPickerSheet';
import { PasteSheet } from './PasteSheet';

type Props = NativeStackScreenProps<RootStackParamList, 'ImportSet'>;

/**
 * A set someone sent, before it's saved (spec §9b): which client it goes to, then *Save
 * set*. Nothing is written until then. A link that can't be read in full is refused.
 */
export default function ImportSetScreen({ route, navigation }: Props) {
  const data = route.params?.data ?? '';
  const read = useMemo(() => readSharedSetData(data), [data]);
  const [pasting, setPasting] = useState(false);
  const closePaste = useCallback(() => setPasting(false), []);

  // On the web, opening a second link in the same tab changes only what follows the `#`,
  // which the navigator ignores: it would go on showing the first set.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onHashChange = (e: HashChangeEvent) => {
      const { pathname, hash } = new URL(e.newURL);
      if (pathname === '/import' && hash) navigation.replace('ImportSet', { data: hash.slice(1) });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [navigation]);

  if (!read.ok) {
    const { title, body } = linkRefusal(read.reason);
    return (
      <View style={styles.screen}>
        <ScreenHeader title="Import set" />
        <View style={styles.refusal}>
          <Text style={styles.refusalTitle}>{title}</Text>
          <Text style={styles.refusalBody}>{body}</Text>
        </View>
        <BottomBar>
          <Button label="Paste it instead" onPress={() => setPasting(true)} />
          <Button kind="primary" label="Done" onPress={() => navigation.goBack()} />
        </BottomBar>
        {pasting ? (
          <PasteSheet onClose={closePaste} onRead={(next) => navigation.replace('ImportSet', { data: next })} />
        ) : null}
      </View>
    );
  }
  // Keyed, so another link starts afresh rather than keeping the first one's client.
  return <ImportSet key={data} set={read.set} navigation={navigation} />;
}

function ImportSet({ set, navigation }: { set: SharedSet; navigation: Props['navigation'] }) {
  const [clients, setClients] = useState<ClientOption[] | null>(null);
  const [existing, setExisting] = useState<ExistingSet | null>(null);
  const [saveAgain, setSaveAgain] = useState(false);
  // Null until *Change* is used: the set then goes to the client it was sent with.
  const [chosen, setChosen] = useState<SaveTo | null>(null);
  const [choosing, setChoosing] = useState(false);
  const saving = useRef(false);
  const { showSnackbar } = useSnackbar();
  const [inSafari] = useState(isIosSafariTab);

  const load = useCallback(async () => {
    const [options, found] = await Promise.all([clientOptions(database), findSameSet(database, set)]);
    setExisting(found);
    setClients(options);
  }, [set]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const closePicker = useCallback(() => setChoosing(false), []);

  if (!clients) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title="Import set" />
      </View>
    );
  }

  const to = chosen ?? saveToFor(set.clientName, clients);
  const toName = 'client' in to ? to.client.name : to.newName;

  const save = async () => {
    if (saving.current) return; // a second tap would add it twice
    saving.current = true;
    try {
      const owner = 'client' in to ? { clientId: to.client.id } : { clientName: to.newName };
      const saved = await importSharedSet(database, set, owner);
      navigation.replace('SetDetail', { setId: saved.id });
      showSnackbar({ message: `Set added to ${toName}`, aboveBar: true });
    } catch (e) {
      saving.current = false;
      if (e instanceof DuplicateClientNameError) {
        // A backup brought in a client with this name while the screen was open.
        setChosen(null);
        await load();
        Alert.alert(`There's already a client called ${e.clientName}`, 'Check who the set goes to, then save again.');
      } else {
        Alert.alert('Could not save the set', e instanceof Error ? e.message : String(e));
      }
    }
  };

  const copyLink = async () => {
    try {
      await copyText(sharedSetUrl(set));
      showSnackbar({ message: 'Link copied. Now open the app.', aboveBar: true });
    } catch (e) {
      Alert.alert('Could not copy the link', e instanceof Error ? e.message : String(e));
    }
  };

  const alreadyHere = existing && !saveAgain ? existing : null;

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Import set" />
      <ScrollView contentContainerStyle={styles.content}>
        {inSafari ? (
          <View style={[styles.card, styles.notice]}>
            <Text style={styles.noticeTitle}>Is the app on your home screen?</Text>
            <Text style={[styles.noticeBody, styles.muted]}>
              iPhone opens links in Safari, which keeps its own separate list of clients. Copy the link, open the app,
              then tap + and Import set.
            </Text>
            <TextAction label="Copy link" onPress={copyLink} />
          </View>
        ) : null}

        {alreadyHere ? (
          <View style={[styles.already, styles.notice]}>
            <Text style={styles.noticeTitle}>You already have this set</Text>
            <Text style={styles.noticeBody}>It’s under {alreadyHere.clientName}, with the same measurements.</Text>
          </View>
        ) : (
          <>
            <SectionLabel title="Save to" />
            <View style={[styles.card, styles.saveTo]}>
              <View style={styles.main}>
                <Text style={styles.name} numberOfLines={1}>
                  {toName}
                </Text>
                <Text style={[styles.line, styles.muted]}>{saveToLine(to)}</Text>
              </View>
              <TextAction label="Change" accessibilityLabel="Change the client" onPress={() => setChoosing(true)} style={styles.change} />
            </View>
            {'client' in to && to.client.setCount > 0 ? (
              <Text style={[styles.hint, styles.muted]}>It’s added as a new set. Their other sets don’t change.</Text>
            ) : null}
          </>
        )}

        <SectionLabel title="Measurements" aside={`${set.items.length} ${set.items.length === 1 ? 'item' : 'items'}`} />
        <SharedSetCard set={set} />
      </ScrollView>

      <BottomBar>
        {alreadyHere ? (
          <>
            {/* Back to choosing the client, so it's clear where the second copy goes. */}
            <Button label="Save again" onPress={() => setSaveAgain(true)} />
            <Button
              kind="primary"
              label="Open set"
              onPress={() => navigation.replace('SetDetail', { setId: alreadyHere.setId })}
            />
          </>
        ) : (
          <Button kind={inSafari ? 'plain' : 'primary'} label={inSafari ? 'Save in Safari' : 'Save set'} onPress={save} />
        )}
      </BottomBar>

      {choosing ? (
        <ClientPickerSheet
          clients={clients}
          current={to}
          sentName={set.clientName}
          onClose={closePicker}
          onChoose={(next) => {
            setChosen(next);
            setChoosing(false);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card },
  notice: { marginTop: space.sm, paddingHorizontal: space.lg, paddingVertical: 14 },
  already: { backgroundColor: colors.accentTint, borderRadius: radius.card },
  noticeTitle: { fontFamily: fonts.bold, fontSize: fontSizes.base, color: colors.text },
  noticeBody: { fontFamily: fonts.body, fontSize: fontSizes.sm, lineHeight: 20, color: colors.text, marginTop: space.xs },
  muted: { color: colors.muted },
  saveTo: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 10 },
  main: { flex: 1, minWidth: 0 },
  name: { fontFamily: fonts.semibold, fontSize: fontSizes.base, color: colors.text },
  line: { fontFamily: fonts.body, fontSize: fontSizes.sm, marginTop: 2 },
  change: { alignSelf: 'center' },
  hint: { fontFamily: fonts.body, fontSize: fontSizes.sm, lineHeight: 20, marginTop: space.sm },
  refusal: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingHorizontal: space.xxl },
  refusalTitle: { fontFamily: fonts.titleSemi, fontSize: 22, color: colors.text, textAlign: 'center' },
  refusalBody: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.muted, textAlign: 'center' },
});
