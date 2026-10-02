import http from '../../api/http';

export const advisorEmailsApi = {
  list: (page) => http.get('/advisor-emails', { params: { page, limit: 20 } }),
  getById: (id) => http.get(`/advisor-emails/${id}`),
};
