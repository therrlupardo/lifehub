import { isHttpUrl } from './routine-editing';

describe('isHttpUrl', () => {
  it('accepts absolute http(s) URLs', () => {
    expect(isHttpUrl('https://www.youtube.com/watch?v=abc')).toBe(true);
    expect(isHttpUrl('http://example.com')).toBe(true);
  });

  it('rejects other schemes and non-URLs', () => {
    expect(isHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isHttpUrl('ftp://example.com')).toBe(false);
    expect(isHttpUrl('youtube.com/abc')).toBe(false);
    expect(isHttpUrl('')).toBe(false);
  });
});
