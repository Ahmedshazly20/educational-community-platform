/**
 * YouTube URL parser for embedded in-app player.
 * Only accepts exact allowed hosts: youtube.com, www.youtube.com, m.youtube.com, youtu.be.
 * Rejects any look-alike hosts (e.g. not-youtube.com, youtube.com.evil.com, etc.).
 */

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
]);

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

export interface ParsedYouTubeInfo {
  videoId: string;
  listId?: string;
  originalUrl: string;
}

/**
 * Extracts a YouTube Video ID from a URL.
 * Returns null if the URL is invalid, unparseable, from an unauthorized host,
 * or does not contain a valid 11-character video ID.
 */
export function parseYouTubeVideoId(rawUrl: string | null | undefined): string | null {
  const info = parseYouTubeUrl(rawUrl);
  return info ? info.videoId : null;
}

export function parseYouTubeUrl(rawUrl: string | null | undefined): ParsedYouTubeInfo | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;

  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  // Enforce protocol (http/https only, prefer https)
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(hostname)) {
    return null;
  }

  let videoId: string | null = null;
  const listId = parsed.searchParams.get('list') || undefined;

  if (hostname === 'youtu.be') {
    // Format: https://youtu.be/<videoId>
    const pathname = parsed.pathname.replace(/^\/+/, '');
    const firstSegment = pathname.split('/')[0];
    if (firstSegment && YOUTUBE_ID_REGEX.test(firstSegment)) {
      videoId = firstSegment;
    }
  } else {
    // youtube.com, www.youtube.com, m.youtube.com
    const pathname = parsed.pathname;

    if (pathname === '/watch') {
      const v = parsed.searchParams.get('v');
      if (v && YOUTUBE_ID_REGEX.test(v)) {
        videoId = v;
      }
    } else if (pathname.startsWith('/embed/')) {
      const segment = pathname.slice('/embed/'.length).split('/')[0];
      if (segment && YOUTUBE_ID_REGEX.test(segment)) {
        videoId = segment;
      }
    } else if (pathname.startsWith('/shorts/')) {
      const segment = pathname.slice('/shorts/'.length).split('/')[0];
      if (segment && YOUTUBE_ID_REGEX.test(segment)) {
        videoId = segment;
      }
    } else if (pathname.startsWith('/v/')) {
      const segment = pathname.slice('/v/'.length).split('/')[0];
      if (segment && YOUTUBE_ID_REGEX.test(segment)) {
        videoId = segment;
      }
    }
  }

  if (!videoId) return null;

  return {
    videoId,
    listId,
    originalUrl: trimmed,
  };
}
