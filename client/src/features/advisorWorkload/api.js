import http from '../../api/http';

const base = '/advisor-workload';
const configPath = (advisorId) =>
  advisorId ? `${base}/configurations/${advisorId}` : `${base}/me/configuration`;

export const advisorWorkloadApi = {
  analytics: (params) => http.get(base + '/analytics', { params, cache: false, dedupe: true }),
  overview: () => http.get(base, { cache: false, dedupe: true }),
  preview: (caseId) => http.get(`${base}/allocation-preview`, { params: { caseId }, cache: false }),
  directCases: () => http.get(base + '/delegatable-cases', { cache: false }),
  directPreview: (caseId) =>
    http.get(base + '/direct-delegation-preview', { params: { caseId }, cache: false }),
  optimize: () => http.get(`${base}/optimization-preview`, { cache: false, dedupe: true }),
  approve: (input) => http.post(base + '/optimization-preview/approve', input),
  delegations: (personal) =>
    http.get(base + (personal ? '/me/delegations' : '/delegations'), { cache: false }),
  revoke: (id, reason) =>
    http.post(base + '/delegations/' + id + '/revoke', reason ? { reason } : {}),
  reliefPreview: (id) => http.get(base + '/relief-preview/' + id, { cache: false }),
  createRelief: (input) => http.post(base + '/relief-requests', input),
  reliefRequests: () => http.get(base + '/relief-requests', { cache: false, dedupe: true }),
  reliefRequest: (id) => http.get(base + '/relief-requests/' + id, { cache: false }),
  respondRelief: (id, input) => http.post(base + '/relief-requests/' + id + '/respond', input),
  history: (params) => http.get(base + '/delegation-history', { params, cache: false }),
  configuration: (advisorId) => http.get(configPath(advisorId), { cache: false }),
  saveConfiguration: (advisorId, input) => http.patch(configPath(advisorId), input),
};
