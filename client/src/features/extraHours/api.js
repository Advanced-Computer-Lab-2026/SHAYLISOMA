import http from '../../api/http';

// REQ-83–85: no decision, withdrawal, filtering or settlement actions.
export const extraHoursApi = {
  options: (studentId) => http.get('/extra-hours-requests/options', { params: { studentId } }),
  create: (input) => http.post('/extra-hours-requests', input),
  list: (query) => http.get('/extra-hours-requests', { params: query }),
  get: (id) => http.get(`/extra-hours-requests/${id}`),
};
