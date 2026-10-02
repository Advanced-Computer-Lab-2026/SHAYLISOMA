import http from '../../api/http';

export const coursesApi = {
  importCsv: (file) => {
    const body = new FormData();
    body.append('file', file);
    return http.post('/courses/import', body);
  },
  remove: (id) => http.delete(`/courses/${id}`),
  list: (page = 1) => http.get('/courses', { params: { page, limit: 20 } }),
  getById: (id) => http.get(`/courses/${id}`),
  create: (input) => http.post('/courses', input),
  update: (id, input) => http.patch(`/courses/${id}`, input),
};
