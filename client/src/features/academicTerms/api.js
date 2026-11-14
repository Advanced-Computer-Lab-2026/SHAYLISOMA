import http from '../../api/http';

export const academicTermsApi = {
  list: (page = 1, search = '') =>
    http.get('/academic-terms', { params: { page, limit: 20, ...(search ? { search } : {}) } }),
  create: (input) => http.post('/academic-terms', input),
  update: (id, input) => http.patch(`/academic-terms/${id}`, input),
  makeCurrent: (id) => http.patch(`/academic-terms/${id}/current`),
};
