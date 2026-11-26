import http from '../../api/http';

export const extraHoursHistoryApi = {
  reversalOptions: () => http.get('/extra-hours-requests/reversal-options'),
  requestReversal: (id, reason) =>
    http.post(`/extra-hours-requests/${id}/request-reversal`, { reason }),
  list: (params) => http.get('/extra-hours-history', { params }),
  get: (id) => http.get(`/extra-hours-history/${id}`),
  withdraw: (id) => http.post(`/extra-hours-history/${id}/withdraw`, {}),
};
