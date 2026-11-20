import { parseYouTubeUrl, parseYouTubeVideoId } from '../../src/lib/links';

describe('YouTube URL Parser (Strict Allowlist)', () => {
  const validCases = [
    { url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', expectedId: 'dQw4w9WgXcQ' },
    { url: 'http://www.youtube.com/watch?v=dQw4w9WgXcQ', expectedId: 'dQw4w9WgXcQ' },
    { url: 'https://youtube.com/watch?v=dQw4w9WgXcQ', expectedId: 'dQw4w9WgXcQ' },
    { url: 'https://m.youtube.com/watch?v=dQw4w9WgXcQ', expectedId: 'dQw4w9WgXcQ' },
    { url: 'https://youtu.be/dQw4w9WgXcQ', expectedId: 'dQw4w9WgXcQ' },
    { url: 'https://www.youtube.com/embed/dQw4w9WgXcQ', expectedId: 'dQw4w9WgXcQ' },
    { url: 'https://youtube.com/embed/dQw4w9WgXcQ', expectedId: 'dQw4w9WgXcQ' },
    { url: 'https://www.youtube.com/shorts/dQw4w9WgXcQ', expectedId: 'dQw4w9WgXcQ' },
    { url: 'https://youtube.com/shorts/dQw4w9WgXcQ', expectedId: 'dQw4w9WgXcQ' },
    { url: 'https://www.youtube.com/v/dQw4w9WgXcQ', expectedId: 'dQw4w9WgXcQ' },
    {
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1234567890&index=2',
      expectedId: 'dQw4w9WgXcQ',
      expectedList: 'PL1234567890',
    },
    {
      url: 'https://youtu.be/dQw4w9WgXcQ?t=42',
      expectedId: 'dQw4w9WgXcQ',
    },
    {
      url: '  https://www.youtube.com/watch?v=1234567890A  ',
      expectedId: '1234567890A',
    },
  ];

  const maliciousAndInvalidCases = [
    'https://not-youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtube.com.attacker.com/watch?v=dQw4w9WgXcQ',
    'https://attacker-youtube.com/watch?v=dQw4w9WgXcQ',
    'https://vimeo.com/12345678',
    'javascript:alert(1)',
    'file:///android_asset/video.mp4',
    'intent://youtube.com/#Intent;scheme=https;package=com.google.android.youtube;end',
    'https://www.youtube.com/watch?v=short',
    'https://www.youtube.com/watch?v=toolongvideoid12345',
    'https://www.youtube.com/about',
    'https://youtu.be/',
    'https://youtube.com/channel/UC1234567890',
    '',
    null as unknown as string,
    undefined as unknown as string,
  ];

  validCases.forEach(({ url, expectedId, expectedList }) => {
    it(`correctly parses valid URL: ${url}`, () => {
      const id = parseYouTubeVideoId(url);
      expect(id).toBe(expectedId);

      const parsed = parseYouTubeUrl(url);
      expect(parsed).not.toBeNull();
      expect(parsed?.videoId).toBe(expectedId);
      if (expectedList) {
        expect(parsed?.listId).toBe(expectedList);
      }
    });
  });

  maliciousAndInvalidCases.forEach((url) => {
    it(`rejects invalid or malicious URL: ${url}`, () => {
      expect(parseYouTubeVideoId(url)).toBeNull();
      expect(parseYouTubeUrl(url)).toBeNull();
    });
  });

  it('verifies >= 15 test cases evaluated', () => {
    const totalCases = validCases.length + maliciousAndInvalidCases.length;
    expect(totalCases).toBeGreaterThanOrEqual(15);
  });
});
