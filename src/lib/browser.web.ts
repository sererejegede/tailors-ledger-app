/** True when the web app was opened from the home screen rather than in a browser tab. */
export function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    // iOS Safari exposes standalone on navigator when launched from the home screen.
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function isIosSafari(): boolean {
  const ua = window.navigator.userAgent;
  // iPadOS 13+ reports as Mac, so also treat touch-capable "Mac" as iOS.
  const iOS = /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && 'ontouchend' in window);
  // Chrome/Firefox on iOS (CriOS/FxiOS) can't Add-to-Home-Screen — only Safari.
  const otherBrowser = /crios|fxios|edgios/i.test(ua);
  return iOS && !otherBrowser;
}

/**
 * True in a Safari tab on an iPhone. Links always open there, and it keeps its data apart
 * from the home-screen app's, so a set saved here wouldn't show up in the app (spec §9b).
 */
export function isIosSafariTab(): boolean {
  return isIosSafari() && !isStandalone();
}

export async function copyText(text: string): Promise<void> {
  await navigator.clipboard.writeText(text);
}
