import http from '../../api/http';

export const advisorsApi = {
  list: (page = 1, search = '') =>
    http.get('/advisors', { params: { page, limit: 20, ...(search ? { search } : {}) } }),
  lookup: (email) => http.get('/advisors/lookup', { params: { email } }),
  add: (id) => http.post(`/advisors/${id}/add`, {}),
  remove: (id) => http.post(`/advisors/${id}/remove`, {}),
};
