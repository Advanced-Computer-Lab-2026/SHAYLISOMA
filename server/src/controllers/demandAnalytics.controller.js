import {
  exportDemandReport,
  getCapacityComponent,
  getDemandRecommendations,
  getDemandReport,
  previewDemandCapacity,
} from '../services/demandDecisions.service.js';
import { getDemandForecast, getTeachingTimes } from '../services/demandPlanning.service.js';
import { getDemandDashboard } from '../services/demandAnalytics.service.js';

export async function showDashboard(req, res) {
  res.set('Cache-Control', 'no-store').json({ data: await getDemandDashboard(req.valid.query) });
}

export async function showComponent(req, res) {
  const data = await getCapacityComponent(req.valid.params, req.valid.query);
  res.set('Cache-Control', 'no-store').json({ data });
}

export async function showTeachingTimes(req, res) {
  res.set('Cache-Control', 'no-store').json({ data: await getTeachingTimes(req.valid.query) });
}

export async function showForecast(req, res) {
  res.set('Cache-Control', 'no-store').json({ data: await getDemandForecast(req.valid.query) });
}

export async function showRecommendations(req, res) {
  res
    .set('Cache-Control', 'no-store')
    .json({ data: await getDemandRecommendations(req.valid.query) });
}

export async function showReport(req, res) {
  res.set('Cache-Control', 'no-store').json(await getDemandReport(req.valid.query));
}

export async function downloadReport(req, res) {
  const csv = await exportDemandReport(req.valid.query);
  res
    .set('Cache-Control', 'no-store')
    .attachment('demand-analytics.csv')
    .type('text/csv')
    .send(csv);
}

export async function showCapacityPreview(req, res) {
  const data = await previewDemandCapacity(req.valid.params, req.valid.query, req.body);
  res.set('Cache-Control', 'no-store').json({ data });
}
