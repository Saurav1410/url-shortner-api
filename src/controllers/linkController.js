import { LinkService } from '../services/linkService.js';

export class LinkController {
  /**
   * POST /api/links - Create a new shortened link
   */
  static async createLink(req, res, next) {
    try {
      const { sanitizedUrl, customCode } = req.body;
      const link = await LinkService.createLink({
        originalUrl: sanitizedUrl,
        customCode
      });

      res.status(201).json({
        success: true,
        message: 'Short link created successfully.',
        data: link
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/links - List shortened links with pagination
   */
  static async listLinks(req, res, next) {
    try {
      const { page, limit } = req.query;
      const result = await LinkService.listLinks({ page, limit });

      res.status(200).json({
        success: true,
        data: result.links,
        pagination: result.pagination
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/links/:code - Get link metadata
   */
  static async getLink(req, res, next) {
    try {
      const { code } = req.params;
      const link = await LinkService.getLinkByCode(code);

      if (!link) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'LINK_NOT_FOUND',
            message: `No shortened link found with code "${code}".`
          }
        });
      }

      res.status(200).json({
        success: true,
        data: link
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /api/links/:code - Delete link and its analytics
   */
  static async deleteLink(req, res, next) {
    try {
      const { code } = req.params;
      const deleted = await LinkService.deleteLink(code);

      if (!deleted) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'LINK_NOT_FOUND',
            message: `Cannot delete: No link found with code "${code}".`
          }
        });
      }

      res.status(200).json({
        success: true,
        message: `Short link "${code}" and associated analytics deleted successfully.`,
        data: deleted
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /:code - Redirect to original URL and record click event
   */
  static async handleRedirect(req, res, next) {
    try {
      const { code } = req.params;

      const refererHeader = req.get('referer') || req.get('referrer');
      const userAgent = req.get('user-agent');
      const ipAddress = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress;

      const originalUrl = await LinkService.handleRedirect(code, {
        refererHeader,
        userAgent,
        ipAddress
      });

      if (!originalUrl) {
        return res.status(404).format({
          'text/html': () => {
            res.send(`
              <!DOCTYPE html>
              <html lang="en">
              <head>
                <meta charset="UTF-8">
                <title>Link Not Found | URL Shortener</title>
                <style>
                  body { font-family: system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #0f172a; color: #f8fafc; }
                  .card { text-align: center; background: #1e293b; padding: 2.5rem; border-radius: 12px; border: 1px solid #334155; max-width: 420px; }
                  h1 { font-size: 2.5rem; margin: 0 0 0.5rem; color: #ef4444; }
                  p { color: #94a3b8; font-size: 1.1rem; line-height: 1.5; }
                  a { display: inline-block; margin-top: 1.5rem; color: #38bdf8; text-decoration: none; font-weight: 600; border: 1px solid #38bdf8; padding: 0.6rem 1.2rem; border-radius: 8px; }
                  a:hover { background: #38bdf8; color: #0f172a; }
                </style>
              </head>
              <body>
                <div class="card">
                  <h1>404</h1>
                  <h2>Link Not Found</h2>
                  <p>The short link <code>${code}</code> does not exist or has been deleted.</p>
                  <a href="/">Go to Home</a>
                </div>
              </body>
              </html>
            `);
          },
          'application/json': () => {
            res.json({
              success: false,
              error: {
                code: 'LINK_NOT_FOUND',
                message: `Short code "${code}" does not exist.`
              }
            });
          },
          default: () => {
            res.send(`404 - Short code "${code}" not found.`);
          }
        });
      }

      // 302 Found redirect (disables permanent caching to ensure analytics are tracked on every visit)
      res.redirect(302, originalUrl);
    } catch (error) {
      next(error);
    }
  }
}
