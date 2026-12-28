import { isIosSafariTab } from '../browser.web';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36';

const open = (userAgent: string, standalone = false) => {
  Object.defineProperty(navigator, 'userAgent', { value: userAgent, configurable: true });
  Object.defineProperty(navigator, 'standalone', { value: standalone, configurable: true });
};

describe('isIosSafariTab', () => {
  it('is only a Safari tab on an iPhone, not the home-screen app or another phone', () => {
    open(IPHONE);
    expect(isIosSafariTab()).toBe(true);
    open(IPHONE, true);
    expect(isIosSafariTab()).toBe(false);
    open(ANDROID);
    expect(isIosSafariTab()).toBe(false);
  });
});
