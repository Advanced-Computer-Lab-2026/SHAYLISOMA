import http from '../../api/http';

export const coursesApi = {
  importCsv: (file) => {
    const body = new FormData();
    body.append('file', file);
    return http.post('/courses/import', body);
  },
  remove: (id) => http.delete(`/courses/${id}`),
  list: (page = 1, limit = 20, search = '') =>
    http.get('/courses', { params: { page, limit, ...(search ? { search } : {}) } }),
  getById: (id) => http.get(`/courses/${id}`),
  create: (input) => http.post('/courses', input),
  update: (id, input) => http.patch(`/courses/${id}`, input),
};
