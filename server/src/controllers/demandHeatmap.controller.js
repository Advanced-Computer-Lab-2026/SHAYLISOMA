import { getDemandHeatmapMetadata } from '../services/demandHeatmap.service.js';

export async function showDemandHeatmapMetadata(_req, res) {
  res.set('Cache-Control', 'no-store').json({ data: await getDemandHeatmapMetadata() });
}
