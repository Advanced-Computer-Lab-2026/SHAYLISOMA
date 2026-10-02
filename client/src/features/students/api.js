import http from '../../api/http';

export const studentsApi = {
  list: ({ page = 1, limit = 20, search } = {}) =>
    http.get('/students', {
      params: { page, limit, ...(search ? { search } : {}) },
    }),
};
