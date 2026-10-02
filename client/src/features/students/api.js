import http from '../../api/http';

export const studentsApi = {
  listAdvisors: () => http.get('/students/advisors'),
  getById: (id) => http.get(`/students/${id}`),
  assignAdvisor: (id, advisorId) => http.post(`/students/${id}/assign-advisor`, { advisorId }),

  list: ({ page = 1, limit = 20, ...filters } = {}) => {
    const params = { page, limit };
    for (const [key, value] of Object.entries(filters)) {
      if (value !== '' && value !== undefined && value !== null) params[key] = value;
    }
    return http.get('/students', { params });
  },
};
