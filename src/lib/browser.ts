/** Which browser the web app is open in. The phone app isn't in one; see browser.web.ts. */
export function isIosSafariTab(): boolean {
  return false;
}

/** Only the web app has text to copy; the phone app opens its share sheet instead. */
export async function copyText(_text: string): Promise<void> {}
