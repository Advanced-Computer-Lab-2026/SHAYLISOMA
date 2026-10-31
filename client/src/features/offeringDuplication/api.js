import http from '../../api/http';

export const offeringDuplicationApi = {
  terms: () => http.get('/academic-terms', { params: { page: 1, limit: 100 } }),
  duplicate: (input) => http.post('/course-offering-duplications', input),
};
