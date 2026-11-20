import DOMPurify from 'dompurify';
import { getContentMediaBaseHost } from './config';

const ALLOWED_TAGS = [
  'p',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'strong',
  'em',
  'a',
  'img',
  'br',
  'blockquote',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'bdi',
  'span',
];

const ALLOWED_ATTR = ['href', 'src', 'alt', 'title', 'target', 'rel', 'dir', 'colspan', 'rowspan'];

export function isAllowedImageSrc(src: string, extraAllowedOrigin?: string | null): boolean {
  const trimmed = src.trim();
  if (!trimmed) return false;
  // Allow local relative assets in mock/dev
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/src/assets/')) {
    return true;
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:') return false;
    const baseOrigin = extraAllowedOrigin ?? getContentMediaBaseHost();
    if (baseOrigin && url.origin !== baseOrigin) {
      return false;
    }
    return url.pathname.includes('/storage/v1/object/public/content-media/');
  } catch {
    return false;
  }
}

export function isAllowedLinkHref(href: string): boolean {
  const trimmed = href.trim();
  if (!trimmed) return false;
  try {
    const url = new URL(trimmed);
    return url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeRichHtml(
  dirtyHtml: string,
  options?: { allowedMediaOrigin?: string | null }
): string {
  if (!dirtyHtml) return '';

  // Note: DOMPurify runs in browser DOM (or jsdom in tests)
  const clean = DOMPurify.sanitize(dirtyHtml, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'svg'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'style'],
  });

  if (typeof DOMParser === 'undefined') {
    return clean;
  }

  const doc = new DOMParser().parseFromString(clean, 'text/html');

  // Enforce safe https links with target="_blank" rel="noopener noreferrer"
  const links = Array.from(doc.querySelectorAll('a'));
  for (const link of links) {
    const href = link.getAttribute('href') ?? '';
    if (!isAllowedLinkHref(href)) {
      const textNode = doc.createTextNode(link.textContent ?? '');
      link.replaceWith(textNode);
    } else {
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
    }
  }

  // Enforce strict content-media image host restriction
  const imgs = Array.from(doc.querySelectorAll('img'));
  for (const img of imgs) {
    const src = img.getAttribute('src') ?? '';
    if (!isAllowedImageSrc(src, options?.allowedMediaOrigin)) {
      img.remove();
    } else {
      img.setAttribute('referrerpolicy', 'no-referrer');
      if (!img.getAttribute('alt')) {
        img.setAttribute('alt', 'شكل توضيحي');
      }
    }
  }

  return doc.body.innerHTML;
}
