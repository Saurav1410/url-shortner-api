import { query } from '../config/db.js';
import { parseUserAgent } from '../utils/userAgentParser.js';
import { LinkService } from './linkService.js';

/**
 * Service to aggregate and return analytics for shortened URLs
 */
export class AnalyticsService {
  /**
   * Get detailed click analytics for a specific short link code
   * @param {string} code - Short code
   * @param {{ days?: number }} options
   */
  static async getLinkAnalytics(code, options = {}) {
    const days = Math.min(90, Math.max(1, parseInt(options.days, 10) || 30));

    // 1. Fetch URL info
    const linkResult = await query('SELECT * FROM urls WHERE short_code = $1', [code]);
    if (linkResult.rows.length === 0) {
      return null;
    }

    const link = linkResult.rows[0];
    const urlId = link.id;

    // 2. Fetch aggregations concurrently
    const [clicksByDayResult, topReferrersResult, userAgentsResult, recentClicksResult] = await Promise.all([
      // Clicks per day for the last N days
      query(
        `SELECT 
           TO_CHAR(clicked_at, 'YYYY-MM-DD') AS date,
           COUNT(*)::int AS clicks
         FROM clicks
         WHERE url_id = $1 AND clicked_at >= CURRENT_DATE - ($2 || ' days')::INTERVAL
         GROUP BY TO_CHAR(clicked_at, 'YYYY-MM-DD')
         ORDER BY date ASC`,
        [urlId, days]
      ),

      // Top referrers
      query(
        `SELECT 
           referrer,
           COUNT(*)::int AS clicks
         FROM clicks
         WHERE url_id = $1
         GROUP BY referrer
         ORDER BY clicks DESC
         LIMIT 10`,
        [urlId]
      ),

      // Raw user agent breakdown for parsing
      query(
        `SELECT 
           user_agent,
           COUNT(*)::int AS clicks
         FROM clicks
         WHERE url_id = $1
         GROUP BY user_agent
         ORDER BY clicks DESC
         LIMIT 100`,
        [urlId]
      ),

      // Recent 10 clicks
      query(
        `SELECT 
           id,
           referrer,
           user_agent,
           ip_address::text,
           clicked_at
         FROM clicks
         WHERE url_id = $1
         ORDER BY clicked_at DESC
         LIMIT 10`,
        [urlId]
      )
    ]);

    // Aggregate browser, OS, and device metrics from user agent records
    const browsersMap = new Map();
    const osMap = new Map();
    const devicesMap = new Map();

    for (const row of userAgentsResult.rows) {
      const { browser, os, device } = parseUserAgent(row.user_agent);
      const count = row.clicks;

      browsersMap.set(browser, (browsersMap.get(browser) || 0) + count);
      osMap.set(os, (osMap.get(os) || 0) + count);
      devicesMap.set(device, (devicesMap.get(device) || 0) + count);
    }

    const formatBreakdown = (map) =>
      Array.from(map.entries())
        .map(([name, clicks]) => ({ name, clicks }))
        .sort((a, b) => b.clicks - a.clicks);

    return {
      link: LinkService.formatLink(link),
      analytics: {
        totalClicks: parseInt(link.clicks_count || 0, 10),
        timeframeDays: days,
        clicksByDay: clicksByDayResult.rows,
        topReferrers: topReferrersResult.rows,
        devices: formatBreakdown(devicesMap),
        browsers: formatBreakdown(browsersMap),
        operatingSystems: formatBreakdown(osMap),
        recentClicks: recentClicksResult.rows.map((c) => {
          const parsed = parseUserAgent(c.user_agent);
          return {
            id: String(c.id),
            referrer: c.referrer,
            browser: parsed.browser,
            os: parsed.os,
            device: parsed.device,
            ipAddress: c.ip_address,
            clickedAt: c.clicked_at
          };
        })
      }
    };
  }

  /**
   * Get global system analytics summary
   */
  static async getSystemOverview() {
    const [urlsCountResult, clicksCountResult, activeTodayResult] = await Promise.all([
      query('SELECT COUNT(*)::int AS total FROM urls'),
      query('SELECT COUNT(*)::int AS total FROM clicks'),
      query("SELECT COUNT(*)::int AS total FROM clicks WHERE clicked_at >= CURRENT_DATE")
    ]);

    return {
      totalLinks: urlsCountResult.rows[0]?.total || 0,
      totalClicks: clicksCountResult.rows[0]?.total || 0,
      clicksToday: activeTodayResult.rows[0]?.total || 0
    };
  }
}
