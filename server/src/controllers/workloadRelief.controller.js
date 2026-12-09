import { loadAdvisorWorkload } from '../services/advisorWorkload.service.js';
import {
  buildReliefPreview,
  createReliefRequest,
  decideReliefRequest,
  getReliefRequest,
  listReliefRequests,
} from '../services/workloadRelief.service.js';
import { getDelegationHistory } from '../services/delegationHistory.service.js';

export async function reliefPreview(req, res) {
  const now = new Date();
  res
    .set('Cache-Control', 'no-store')
    .json({
      data: buildReliefPreview(await loadAdvisorWorkload(null, now), req.valid.params.id, now),
    });
}
export async function createRelief(req, res) {
  res
    .set('Cache-Control', 'no-store')
    .status(201)
    .json({ data: await createReliefRequest(req.user, req.body) });
}
export async function listRelief(req, res) {
  res.set('Cache-Control', 'no-store').json({ data: await listReliefRequests(req.user) });
}
export async function getRelief(req, res) {
  res
    .set('Cache-Control', 'no-store')
    .json({ data: await getReliefRequest(req.valid.params.id, req.user) });
}
export async function decideRelief(req, res) {
  res
    .set('Cache-Control', 'no-store')
    .json({ data: await decideReliefRequest(req.valid.params.id, req.user, req.body) });
}
export async function history(req, res) {
  res.set('Cache-Control', 'no-store').json(await getDelegationHistory(req.user, req.valid.query));
}
