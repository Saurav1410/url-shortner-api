import { query } from '../config/db.js';
import { generateShortCode } from '../utils/codeGenerator.js';
import { parseReferrer } from '../utils/userAgentParser.js';
import env from '../config/env.js';

/**
 * Service to handle URL shortening operations
 */
export class LinkService {
  /**
   * Formats a raw database row into an API response object
   */
  static formatLink(row) {
    if (!row) return null;
    return {
      id: String(row.id),
      code: row.short_code,
      originalUrl: row.long_url,
      shortUrl: `${env.baseUrl}/${row.short_code}`,
      clicksCount: parseInt(row.clicks_count || 0, 10),
      isActive: row.is_active,
      expiresAt: row.expires_at,
      createdAt: row.created_at
    };
  }

  /**
   * Shorten a new URL (with auto-generated or custom code)
   */
  static async createLink({ originalUrl, customCode = null }) {
    if (customCode) {
      // Check if custom code exists
      const existing = await query('SELECT id FROM urls WHERE short_code = $1', [customCode]);
      if (existing.rows.length > 0) {
        const error = new Error(`Short code "${customCode}" is already in use.`);
        error.statusCode = 409;
        error.errorCode = 'CODE_ALREADY_EXISTS';
        throw error;
      }

      const result = await query(
        `INSERT INTO urls (short_code, long_url)
         VALUES ($1, $2)
         RETURNING *`,
        [customCode, originalUrl]
      );

      return this.formatLink(result.rows[0]);
    }

    // Auto-generate code with collision retry handling
    let attempts = 0;
    const maxAttempts = 5;
    let codeLength = 6;

    while (attempts < maxAttempts) {
      const code = generateShortCode(codeLength);
      try {
        const result = await query(
          `INSERT INTO urls (short_code, long_url)
           VALUES ($1, $2)
           RETURNING *`,
          [code, originalUrl]
        );
        return this.formatLink(result.rows[0]);
      } catch (err) {
        // If unique constraint violation, retry with new code
        if (err.code === '23505') {
          attempts++;
          if (attempts >= 3) codeLength++;
          continue;
        }
        throw err;
      }
    }

    const error = new Error('Failed to generate a unique short code after multiple attempts.');
    error.statusCode = 500;
    error.errorCode = 'CODE_GENERATION_FAILED';
    throw error;
  }

  /**
   * Get link metadata by short code
   */
  static async getLinkByCode(code) {
    const result = await query('SELECT * FROM urls WHERE short_code = $1', [code]);
    if (result.rows.length === 0) return null;
    return this.formatLink(result.rows[0]);
  }

  /**
   * List links with pagination
   */
  static async listLinks({ page = 1, limit = 20 }) {
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const offset = (safePage - 1) * safeLimit;

    const countResult = await query('SELECT COUNT(*) AS total FROM urls');
    const total = parseInt(countResult.rows[0]?.total || '0', 10);

    const rowsResult = await query(
      `SELECT * FROM urls
       ORDER BY created_at DESC
       LIMIT $1 OFFSET $2`,
      [safeLimit, offset]
    );

    return {
      links: rowsResult.rows.map(this.formatLink),
      pagination: {
        page: safePage,
        limit: safeLimit,
        totalItems: total,
        totalPages: Math.ceil(total / safeLimit)
      }
    };
  }

  /**
   * Delete a link and its clicks by short code
   */
  static async deleteLink(code) {
    const result = await query(
      'DELETE FROM urls WHERE short_code = $1 RETURNING *',
      [code]
    );

    if (result.rows.length === 0) {
      return null;
    }

    return this.formatLink(result.rows[0]);
  }

  /**
   * Look up a link for redirection, update click counter, and asynchronously log click analytics event
   */
  static async handleRedirect(code, { refererHeader, userAgent, ipAddress }) {
    // 1. Fetch link
    const result = await query(
      'SELECT id, long_url, is_active, expires_at FROM urls WHERE short_code = $1',
      [code]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const link = result.rows[0];

    // Check active status
    if (link.is_active === false) {
      return null;
    }

    // Check expiration
    if (link.expires_at && new Date(link.expires_at) < new Date()) {
      return null;
    }

    const cleanReferrer = parseReferrer(refererHeader);
    const safeIp = ipAddress ? String(ipAddress).replace(/[^0-9a-fA-F:.]/g, '').slice(0, 45) : null;

    // 2. Increment click count and record click log in background (non-blocking for fast redirect)
    Promise.all([
      query(
        'UPDATE urls SET clicks_count = clicks_count + 1 WHERE id = $1',
        [link.id]
      ),
      query(
        `INSERT INTO clicks (url_id, referrer, user_agent, ip_address, clicked_at)
         VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)`,
        [link.id, cleanReferrer, (userAgent || '').slice(0, 500), safeIp]
      )
    ]).catch((err) => {
      console.error(`[Click Tracking Error] Failed to log click for URL ${link.id}:`, err);
    });

    return link.long_url;
  }
}
