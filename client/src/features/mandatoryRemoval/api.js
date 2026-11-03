import http from '../../api/http';

export const mandatoryRemovalApi = {
  list: (page, search) =>
    http.get('/mandatory-course-removal-requests', {
      params: { page, limit: 20, ...(search && { search }) },
    }),
  submit: (input) => http.post('/mandatory-course-removal-requests', input),
};
