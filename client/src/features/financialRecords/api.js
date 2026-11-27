import http from '../../api/http';
import { staffFinancialParams } from './staffQuery';
// REQ-97/98: read-only pagination. Owner identity never comes from query parameters.
export const financialRecordsApi = {
  mine: (page) => http.get('/extra-hours-financial-records/mine', { params: { page, limit: 20 } }),
  pendingReversals: () => http.get('/extra-hours-financial-records/pending-reversals'),
  declineReversal: (resource, id, reason, reversalRequestId) =>
    http.post(`/extra-hours-financial-records/${resource}/${id}/decline-reversal`, {
      reason,
      reversalRequestId,
    }),
  // REQ-101
  details: (resource, id) =>
    http.get(
      '/extra-hours-financial-records/' +
        encodeURIComponent(resource) +
        '/' +
        encodeURIComponent(id),
    ),
  // REQ-102
  reverse: (resource, id, reason, reversalRequestId) =>
    http.post(
      '/extra-hours-financial-records/' +
        encodeURIComponent(resource) +
        '/' +
        encodeURIComponent(id) +
        '/reverse',
      { reason, reversalRequestId },
    ),
  // REQ-99/100
  list: (page, filters) =>
    http.get('/extra-hours-financial-records', { params: staffFinancialParams(page, filters) }),
};
