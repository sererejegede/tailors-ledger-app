import { shareText } from '../shareText.web';

const writeText = jest.fn();
const setShare = (share: unknown) => Object.defineProperty(navigator, 'share', { value: share, configurable: true });

beforeEach(() => {
  writeText.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
});
afterEach(() => setShare(undefined));

describe('shareText (web)', () => {
  it("opens the browser's share sheet", async () => {
    const share = jest.fn().mockResolvedValue(undefined);
    setShare(share);
    expect(await shareText('hello')).toBe('shared');
    expect(share).toHaveBeenCalledWith({ text: 'hello' });
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copies the text when the browser has no share sheet', async () => {
    setShare(undefined);
    expect(await shareText('hello')).toBe('copied');
    expect(writeText).toHaveBeenCalledWith('hello');
  });

  it('treats closing the share sheet as fine, and passes on a real failure', async () => {
    const failWith = (name: string) =>
      setShare(jest.fn().mockRejectedValue(Object.assign(new Error('no'), { name })));
    failWith('AbortError');
    expect(await shareText('hello')).toBe('shared');
    failWith('NotAllowedError');
    await expect(shareText('hello')).rejects.toThrow('no');
  });
});
