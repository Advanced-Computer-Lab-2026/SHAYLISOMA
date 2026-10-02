import http from '../../api/http';

export const usersApi = {
  list: ({ page = 1, limit = 20, ...filters } = {}) => {
    const params = { page, limit };
    for (const [key, value] of Object.entries(filters)) {
      if (value !== '' && value !== undefined && value !== null) params[key] = value;
    }
    return http.get('/users', { params });
  },
  getById: (id) => http.get(`/users/${id}`),
  activate: (id) => http.post(`/users/${id}/activate`, {}),
  deactivate: (id) => http.post(`/users/${id}/deactivate`, {}),
};
