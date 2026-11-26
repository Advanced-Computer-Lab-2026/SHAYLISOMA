import http from '../../api/http';

export const mandatoryRemovalApi = {
  advisors: () => http.get('/mandatory-course-removal-requests/advisors'),
  getById: (id) => http.get(`/mandatory-course-removal-requests/${id}`),
  decide: (id, input) => http.patch(`/mandatory-course-removal-requests/${id}/decision`, input),
  list: (params) =>
    http.get('/mandatory-course-removal-requests', {
      params: Object.fromEntries(
        Object.entries({ limit: 20, ...params }).filter(
          ([, value]) => value !== '' && value !== null && value !== undefined,
        ),
      ),
    }),
  submit: (input) => http.post('/mandatory-course-removal-requests', input),
};
