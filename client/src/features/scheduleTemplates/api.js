import http from '../../api/http';

const params = (query = {}) =>
  Object.fromEntries(Object.entries(query).filter(([, v]) => v !== '' && v !== undefined));
export const templatesApi = {
  list: (query) => http.get('/schedule-templates', { params: params(query) }),
  options: (query) => http.get('/schedule-templates/options', { params: params(query) }),
  get: (id) => http.get(`/schedule-templates/${id}`),
  create: (input) => http.post('/schedule-templates', input),
  update: (id, input) => http.patch(`/schedule-templates/${id}`, input),
  publish: (id) => http.post(`/schedule-templates/${id}/publish`, {}),
  unpublish: (id) => http.post(`/schedule-templates/${id}/unpublish`, {}),
};
