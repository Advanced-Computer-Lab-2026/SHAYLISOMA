import http from '../../api/http';

export const advisorsApi = {
  list: (page = 1) => http.get('/advisors', { params: { page, limit: 20 } }),
  lookup: (email) => http.get('/advisors/lookup', { params: { email } }),
  add: (id) => http.post(`/advisors/${id}/add`, {}),
  remove: (id) => http.post(`/advisors/${id}/remove`, {}),
};
