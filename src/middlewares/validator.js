import { isValidCustomCode, isReservedCode } from '../utils/codeGenerator.js';

/**
 * Validates a long URL format.
 * @param {string} urlString
 * @returns {{ valid: boolean, error?: string, sanitized?: string }}
 */
export function validateUrl(urlString) {
  if (!urlString || typeof urlString !== 'string') {
    return { valid: false, error: 'URL is required and must be a string.' };
  }

  const trimmed = urlString.trim();

  if (trimmed.length > 2048) {
    return { valid: false, error: 'URL is too long (maximum 2048 characters).' };
  }

  try {
    const parsed = new URL(trimmed);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { valid: false, error: 'URL must start with http:// or https://' };
    }

    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return { valid: false, error: 'URL must contain a valid domain name.' };
    }

    return { valid: true, sanitized: parsed.href };
  } catch {
    return { valid: false, error: 'Invalid URL format. Please provide a valid absolute URL.' };
  }
}

/**
 * Middleware to validate POST /api/links payload
 */
export function validateCreateLink(req, res, next) {
  const { url, customCode } = req.body || {};

  const urlCheck = validateUrl(url);
  if (!urlCheck.valid) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_URL',
        message: urlCheck.error
      }
    });
  }

  // Attach sanitized URL
  req.body.sanitizedUrl = urlCheck.sanitized;

  if (customCode !== undefined && customCode !== null && customCode !== '') {
    const code = String(customCode).trim();
    if (!isValidCustomCode(code)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_CUSTOM_CODE',
          message: 'Custom code must be 3-32 alphanumeric characters, hyphens, or underscores.'
        }
      });
    }

    if (isReservedCode(code)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'RESERVED_CODE',
          message: `The custom code "${code}" is a reserved system route.`
        }
      });
    }

    req.body.customCode = code;
  } else {
    req.body.customCode = null;
  }

  next();
}
