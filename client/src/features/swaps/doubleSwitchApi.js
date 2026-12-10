import http from '../../api/http';

export const doubleSwitchApi = {
  list: () => http.get('/double-switches', { cache: false }),
  compare: (id) => http.get(`/double-switches/${id}/comparison`),
  respond: (id, action) => http.post(`/double-switches/${id}/${action}`),
};
