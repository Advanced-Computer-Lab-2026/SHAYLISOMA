import http from '../../api/http';
// REQ-91: server prices the approved request; only a payment method is submitted.
export const paymentsApi = {
  start: (requestId, method) =>
    http.post('/extra-hours-payments/requests/' + requestId, { method }, { timeout: 60000 }),
  latest: (requestId) => http.get('/extra-hours-payments/requests/' + requestId + '/latest'),
  reconcile: (id) => http.post('/extra-hours-payments/' + id + '/reconcile', {}),
  // REQ-93
  retry: (id) => http.post('/extra-hours-payments/' + id + '/retry', {}),
  cancel: (id) => http.post('/extra-hours-payments/' + id + '/cancel', {}),
};
