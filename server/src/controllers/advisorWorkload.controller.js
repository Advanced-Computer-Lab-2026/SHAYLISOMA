import {
  getAdvisorWorkload,
  loadAdvisorWorkload,
  previewAdvisorAllocation,
} from '../services/advisorWorkload.service.js';
import {
  getWorkforceConfiguration,
  updateWorkforceConfiguration,
} from '../services/advisorWorkforce.service.js';

import {
  isDelegatableCase,
  optimizeAdvisorWorkload,
} from '../services/advisorWorkloadOptimization.service.js';

import {
  approveAllocation,
  listDelegations,
  revokeDelegation,
} from '../services/advisorDelegation.service.js';

function noStore(res, data) {
  res.set('Cache-Control', 'no-store').json({ data });
}
export async function getOverview(_req, res) {
  noStore(res, await getAdvisorWorkload());
}
export async function getPreview(req, res) {
  const workload = await loadAdvisorWorkload();
  noStore(res, previewAdvisorAllocation(workload, req.valid.query.caseId));
}
export async function getOptimizationPreview(_req, res) {
  noStore(res, optimizeAdvisorWorkload(await loadAdvisorWorkload()));
}
export async function getDirectDelegationPreview(req, res) {
  const now = new Date();
  noStore(
    res,
    optimizeAdvisorWorkload(await loadAdvisorWorkload(null, now), now, req.valid.query.caseId),
  );
}
export async function listDirectDelegationCases(_req, res) {
  const { cases } = await loadAdvisorWorkload();
  noStore(
    res,
    cases
      .filter(isDelegatableCase)
      .map(({ _id, label, points, kind }) => ({ _id, label, points, kind })),
  );
}
export async function approveOptimization(req, res) {
  noStore(res, await approveAllocation(req.user, req.body));
}
export async function getDelegations(req, res) {
  noStore(res, await listDelegations(req.user));
}
export async function cancelDelegation(req, res) {
  noStore(res, await revokeDelegation(req.user, req.valid.params.id, req.body.reason));
}
export async function getConfiguration(req, res) {
  noStore(res, await getWorkforceConfiguration(req.user, req.valid?.params?.id ?? req.user._id));
}
export async function saveConfiguration(req, res) {
  noStore(
    res,
    await updateWorkforceConfiguration(req.user, req.valid?.params?.id ?? req.user._id, req.body),
  );
}
