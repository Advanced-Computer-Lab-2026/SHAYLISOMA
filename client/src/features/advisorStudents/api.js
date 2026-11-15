import http from '../../api/http';

export const advisorStudentsApi = {
  list: (query) =>
    http.get('/advisor/students', {
      params: Object.fromEntries(
        Object.entries(query).filter(([, v]) => v !== '' && v !== undefined),
      ),
    }),
  advisors: () => http.get('/advisor/students/advisors'),
  getById: (id) => http.get(`/advisor/students/${id}`),
};
