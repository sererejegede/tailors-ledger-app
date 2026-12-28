import { Share } from 'react-native';

/** What happened to the text: the share sheet took it (or was closed), or it was copied. */
export type SharedText = 'shared' | 'copied';

/** Opens the phone's share sheet with some text, where the tailor picks WhatsApp. */
export async function shareText(text: string, title: string): Promise<SharedText> {
  await Share.share({ message: text }, { dialogTitle: title });
  return 'shared';
}
