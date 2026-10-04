import { getEligibleSwapGroups } from '../services/eligibleSwapGroups.service.js';

export async function eligibleGroups(req, res) {
  res.json({ data: await getEligibleSwapGroups(req.user) });
}
