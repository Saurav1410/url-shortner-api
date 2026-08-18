import { AnalyticsService } from '../services/analyticsService.js';

export class AnalyticsController {
  /**
   * GET /api/links/:code/analytics - Get analytics for a specific short link
   */
  static async getLinkAnalytics(req, res, next) {
    try {
      const { code } = req.params;
      const { days } = req.query;

      const data = await AnalyticsService.getLinkAnalytics(code, { days });

      if (!data) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'LINK_NOT_FOUND',
            message: `Cannot retrieve analytics: No shortened link found with code "${code}".`
          }
        });
      }

      res.status(200).json({
        success: true,
        data
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/analytics/overview - Get system-wide link & click overview
   */
  static async getOverview(req, res, next) {
    try {
      const data = await AnalyticsService.getSystemOverview();
      res.status(200).json({
        success: true,
        data
      });
    } catch (error) {
      next(error);
    }
  }
}
