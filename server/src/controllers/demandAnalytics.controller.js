import { getDemandComponent, getDemandDashboard } from '../services/demandAnalytics.service.js';

export async function showDashboard(req, res) {
  res.set('Cache-Control', 'no-store').json({ data: await getDemandDashboard(req.valid.query) });
}

export async function showComponent(req, res) {
  const data = await getDemandComponent(req.valid.params, req.valid.query);
  res.set('Cache-Control', 'no-store').json({ data });
}
