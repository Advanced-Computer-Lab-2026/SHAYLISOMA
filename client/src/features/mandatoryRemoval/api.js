import http from '../../api/http';

export const mandatoryRemovalApi = {
  submit: (input) => http.post('/mandatory-course-removal-requests', input),
};
