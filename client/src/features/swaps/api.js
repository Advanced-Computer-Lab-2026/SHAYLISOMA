import http from '../../api/http';

export const swapApi = {
  mine: () => http.get('/swaps/mine'),
  submit: (desiredGroupIds) => http.post('/swaps', { desiredGroupIds }),
  withdraw: (id) => http.post(`/swaps/${id}/withdraw`),
};
