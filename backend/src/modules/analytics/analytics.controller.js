import * as analyticsService from './analytics.service.js';

export async function adminOverview(req, res) {
  const overview = await analyticsService.getAdminOverview();
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, overview });
}
