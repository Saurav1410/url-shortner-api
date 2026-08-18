/**
 * Normalizes HTTP Referer header to a clean domain name or 'Direct'
 * @param {string|undefined} refererHeader
 * @returns {string} Clean referrer name
 */
export function parseReferrer(refererHeader) {
  if (!refererHeader || typeof refererHeader !== 'string') {
    return 'Direct';
  }

  try {
    const url = new URL(refererHeader);
    let hostname = url.hostname.toLowerCase();
    // Strip common subdomains
    if (hostname.startsWith('www.')) {
      hostname = hostname.slice(4);
    }
    if (hostname.startsWith('l.') || hostname.startsWith('lm.')) {
      hostname = hostname.replace(/^(l|lm)\./, ''); // e.g. Facebook redirectors
    }
    if (hostname === 't.co') return 'twitter.com';
    return hostname || 'Direct';
  } catch {
    return refererHeader.slice(0, 100) || 'Direct';
  }
}

/**
 * Extracts basic device and browser info from User-Agent string
 * @param {string|undefined} uaString
 * @returns {{ browser: string, os: string, device: string }}
 */
export function parseUserAgent(uaString = '') {
  const ua = (uaString || '').toLowerCase();

  let browser = 'Other';
  let os = 'Other';
  let device = 'Desktop';

  // Device detection
  if (/mobile|iphone|ipod|android.*mobile|windows phone|blackberry/i.test(ua)) {
    device = 'Mobile';
  } else if (/ipad|tablet|android(?!.*mobile)/i.test(ua)) {
    device = 'Tablet';
  } else if (/bot|crawler|spider|curl|postman|insomnia|wget|python-requests/i.test(ua)) {
    device = 'Bot/API';
  }

  // OS detection
  if (/windows nt 10/i.test(ua)) os = 'Windows 10/11';
  else if (/windows/i.test(ua)) os = 'Windows';
  else if (/macintosh|mac os x/i.test(ua)) os = 'macOS';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/linux/i.test(ua)) os = 'Linux';

  // Browser detection
  if (/postman/i.test(ua)) browser = 'Postman';
  else if (/curl/i.test(ua)) browser = 'cURL';
  else if (/edg\//i.test(ua)) browser = 'Edge';
  else if (/opr\/|opera/i.test(ua)) browser = 'Opera';
  else if (/chrome|crios/i.test(ua) && !/edg\//i.test(ua)) browser = 'Chrome';
  else if (/safari/i.test(ua) && !/chrome|crios/i.test(ua)) browser = 'Safari';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';

  return { browser, os, device };
}
