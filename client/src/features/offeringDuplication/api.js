import http from '../../api/http';

export const offeringDuplicationApi = {
  terms: () => http.get('/academic-terms', { params: { page: 1, limit: 100 } }),
  preview: (params) => http.get('/course-offering-duplications/preview', { params }),
  duplicate: (input) => http.post('/course-offering-duplications', input),
};
