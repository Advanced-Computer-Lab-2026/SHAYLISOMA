import { getDelegatorAnalytics } from '../services/delegatorAnalytics.service.js';

export async function analytics(req, res) {
  res.set('Cache-Control', 'no-store').json({ data: await getDelegatorAnalytics(req.valid.query) });
}
