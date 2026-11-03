import http from '../../api/http';

export const mandatoryRemovalApi = {
  list: (page) => http.get('/mandatory-course-removal-requests', { params: { page, limit: 20 } }),
  submit: (input) => http.post('/mandatory-course-removal-requests', input),
};
