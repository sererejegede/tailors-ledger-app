import type { SharedText } from './shareText';

/**
 * Opens the browser's share sheet with some text. A browser without one (most desktop
 * ones) copies the text instead, ready to paste into a chat.
 */
export async function shareText(text: string): Promise<SharedText> {
  if (!navigator.share) {
    await navigator.clipboard.writeText(text);
    return 'copied';
  }
  try {
    await navigator.share({ text });
  } catch (e) {
    // Closing the share sheet isn't a failure.
    if (!(e instanceof Error && e.name === 'AbortError')) throw e;
  }
  return 'shared';
}
