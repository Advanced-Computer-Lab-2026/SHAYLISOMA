import http from '../../api/http';

export const extraHoursHistoryApi = {
  list: (params) => http.get('/extra-hours-history', { params }),
  get: (id) => http.get(`/extra-hours-history/${id}`),
  withdraw: (id) => http.post(`/extra-hours-history/${id}/withdraw`, {}),
};
