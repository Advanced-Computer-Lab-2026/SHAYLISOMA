import http from '../../api/http';

export const slotChangeRequestsApi = {
  options: () => http.get('/slot-change-requests/options'),
  create: (body) => http.post('/slot-change-requests', body),
  list: (query) => http.get('/slot-change-requests', { params: query }),
  details: (id) => http.get(`/slot-change-requests/${id}`),
  withdraw: (id) => http.post(`/slot-change-requests/${id}/withdraw`, {}),
  staffList: (query) => http.get('/slot-change-requests/staff', { params: query }),
};
