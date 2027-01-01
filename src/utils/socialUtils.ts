const ALLOWED_FB_HOSTS = new Set([
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'mbasic.facebook.com',
  'fb.com',
  'www.fb.com',
]);

function isSafeFacebookHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (ALLOWED_FB_HOSTS.has(host)) return true;
  return host.endsWith('.facebook.com') || host.endsWith('.fb.com');
}

export interface NormalizedFacebookResult {
  valid: boolean;
  url: string | null;
  error?: string;
}

/**
 * Validates and normalizes a member's Facebook ID, username, or profile URL.
 * Enforces https://www.facebook.com/... or https://fb.com/... and rejects unsafe schemes.
 */
export function normalizeFacebookInput(rawInput: string): NormalizedFacebookResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { valid: true, url: null };
  }

  // Reject dangerous schemes, whitespace, or HTML injection characters
  if (/[\s<>"'`\\]/.test(trimmed)) {
    return {
      valid: false,
      url: null,
      error: 'Facebook ID or URL cannot contain spaces or special characters.',
    };
  }
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return {
      valid: false,
      url: null,
      error: 'Invalid URL scheme. Enter a Facebook username, numeric ID, or facebook.com link.',
    };
  }

  // Strip leading @ if entered like @tanvir.khan
  const cleaned = trimmed.replace(/^@+/, '');
  if (!cleaned) {
    return { valid: true, url: null };
  }

  // Case A: Full URL or domain string (contains protocol or facebook/fb domain)
  const looksLikeUrl =
    /^https?:\/\//i.test(cleaned) ||
    /^(?:www\.|m\.|mbasic\.)?(?:facebook|fb)\.com(?:\/|$)/i.test(cleaned);

  if (looksLikeUrl) {
    const candidate = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return {
          valid: false,
          url: null,
          error: 'Only HTTP/HTTPS Facebook profile links are supported.',
        };
      }
      if (!isSafeFacebookHost(parsed.hostname)) {
        return {
          valid: false,
          url: null,
          error: 'Please enter a valid facebook.com or fb.com profile link or username.',
        };
      }

      const cleanPath = parsed.pathname.replace(/\/+$/, '');
      if (!cleanPath || cleanPath === '/') {
        return {
          valid: false,
          url: null,
          error: 'Please include your Facebook username or profile path (e.g. facebook.com/your.id).',
        };
      }

      const normalizedOrigin = parsed.hostname.endsWith('fb.com')
        ? 'https://fb.com'
        : 'https://www.facebook.com';
      const normalizedUrl = `${normalizedOrigin}${cleanPath}${parsed.search}`;

      if (normalizedUrl.length > 260) {
        return {
          valid: false,
          url: null,
          error: 'Facebook URL is too long.',
        };
      }

      return { valid: true, url: normalizedUrl };
    } catch {
      return {
        valid: false,
        url: null,
        error: 'Invalid Facebook profile link format.',
      };
    }
  }

  // Reject arbitrary non-Facebook domains (e.g. example.com/foo)
  if (/^[a-z0-9-]+\.[a-z]{2,}\//i.test(cleaned) || /:\/\//.test(cleaned)) {
    return {
      valid: false,
      url: null,
      error: 'Please enter a Facebook ID, username, or facebook.com URL.',
    };
  }

  // Case B: Plain username / numeric ID / profile.php?id=...
  if (cleaned.startsWith('profile.php')) {
    if (!/^profile\.php\?id=[0-9]+$/i.test(cleaned)) {
      return {
        valid: false,
        url: null,
        error: 'Use profile.php?id=NUMERIC_ID or your Facebook username.',
      };
    }
    return { valid: true, url: `https://www.facebook.com/${cleaned}` };
  }

  if (!/^[a-zA-Z0-9._-]{3,100}$/.test(cleaned)) {
    return {
      valid: false,
      url: null,
      error: 'Enter a valid Facebook username (3+ chars), numeric ID, or full facebook.com URL.',
    };
  }

  return {
    valid: true,
    url: `https://www.facebook.com/${cleaned}`,
  };
}

/**
 * Guards rendered <a href> attributes against any malformed or non-Facebook URL.
 */
export function getSafeFacebookHref(url?: string | null): string | null {
  if (!url) return null;
  const res = normalizeFacebookInput(url);
  return res.valid ? res.url : null;
}

/**
 * Formats a stored Facebook URL into a clean compact handle or ID label for UI display.
 */
export function formatFacebookHandle(url?: string | null): string {
  const safe = getSafeFacebookHref(url);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    const idParam = parsed.searchParams.get('id');
    if (parsed.pathname.toLowerCase() === '/profile.php' && idParam) {
      return `fb.com/${idParam}`;
    }
    const slug = parsed.pathname.replace(/^\/+|\/+$/g, '');
    if (slug.startsWith('share/')) {
      return `facebook.com/${slug}`;
    }
    return slug ? `@${slug}` : 'Facebook';
  } catch {
    return 'Facebook';
  }
}

/**
 * Builds the canonical shareable URL for a member's public profile page.
 */
export function getPublicMemberProfileUrl(memberCode: string): string {
  const path = `/members/${encodeURIComponent(memberCode)}`;
  if (typeof window === 'undefined' || !window.location?.hostname) {
    return `https://bondon2017.netlify.app${path}`;
  }
  const host = window.location.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host.endsWith('.run.app')
  ) {
    return `https://bondon2017.netlify.app${path}`;
  }
  return `${window.location.origin}${path}`;
}

