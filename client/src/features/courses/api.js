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
  /** Every course matching `search` (one request per 100, the server's largest page). */
  listAll: async (search = '') => {
    const first = await coursesApi.list(1, 100, search);
    const pages = Math.ceil((first.meta?.total ?? 0) / 100);
    const rest = await Promise.all(
      Array.from({ length: Math.max(0, pages - 1) }, (_, i) => coursesApi.list(i + 2, 100, search)),
    );
    return { ...first, data: [first, ...rest].flatMap((page) => page.data ?? []) };
  },
  getById: (id) => http.get(`/courses/${id}`),
  create: (input) => http.post('/courses', input),
  update: (id, input) => http.patch(`/courses/${id}`, input),
};
