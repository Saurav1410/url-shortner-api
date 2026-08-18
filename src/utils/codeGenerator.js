import crypto from 'crypto';

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const RESERVED_CODES = new Set([
  'api',
  'health',
  'analytics',
  'links',
  'shorten',
  'dashboard',
  'docs',
  'favicon.ico',
  'robots.txt',
  'public',
  'static'
]);

/**
 * Generates a random Base62 short code.
 * @param {number} length - Desired code length (default 6)
 * @returns {string} Short code
 */
export function generateShortCode(length = 6) {
  const bytes = crypto.randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i++) {
    code += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return code;
}

/**
 * Validates a custom short code format.
 * Allowed: alphanumeric, hyphens, and underscores, length 3-32.
 * @param {string} code
 * @returns {boolean}
 */
export function isValidCustomCode(code) {
  if (typeof code !== 'string') return false;
  const regex = /^[a-zA-Z0-9_-]{3,32}$/;
  return regex.test(code);
}

/**
 * Checks if a code is a system-reserved route name.
 * @param {string} code
 * @returns {boolean}
 */
export function isReservedCode(code) {
  if (!code) return false;
  return RESERVED_CODES.has(code.toLowerCase());
}
