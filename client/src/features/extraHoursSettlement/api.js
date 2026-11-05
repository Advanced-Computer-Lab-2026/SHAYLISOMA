import http from '../../api/http';
const base = '/extra-hours-settlements/';
export const settlementApi = {
  defer: (id) => http.post(base + id + '/defer', {}),
  get: (id) => http.get(base + id),
  pay: (id, method) => http.post(base + id + '/pay', { method }),
  confirm: (id) => http.post(base + id + '/confirm-payment', {}),
};
