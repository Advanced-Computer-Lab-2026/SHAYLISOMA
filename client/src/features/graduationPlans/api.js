import http from '../../api/http';
const base = '/graduation-plans';
export const graduationApi = {
  list: (query = {}) =>
    http.get(base, { params: typeof query === 'number' ? { page: query } : query }),
  advisors: () => http.get(`${base}/advisors`),
  decidePlan: (id, body) => http.post(`${base}/${id}/decide`, body),
  get: (id) => http.get(base + '/' + id, { cache: false }),
  delegatedOptions: (id) => http.get(base + '/' + id + '/delegated-options', { cache: false }),
  coverage: (id) => http.get(base + '/' + id + '/coverage', { cache: false }),
  giveCoverage: (id, body) => http.post(base + '/' + id + '/coverage', body),
  withdrawCoverage: (id) => http.delete(base + '/' + id + '/coverage'),
  options: (student) => http.get(`${base}/options/${student}`),
  create: (body) => http.post(base, body),
  save: (id, body) => http.patch(`${base}/${id}`, body),
  remove: (id, version) => http.delete(`${base}/${id}`, { data: { version } }),
  submit: (id, version) => http.post(`${base}/${id}/submit`, { version }),
  exits: (page) => http.get(`${base}/exit-exams`, { params: { page } }),
  getExit: (id) => http.get(`${base}/exit-exams/${id}`),
  requestExit: (body) => http.post(`${base}/exit-exams`, body),
  decide: (id, body) => http.post(`${base}/exit-exams/${id}/decide`, body),
};
