import http from '../../api/http';

export const swapApi = {
  mine: () => http.get('/swaps/mine'),
  eligible: () => http.get('/swaps/eligible'),
  complete: (id) => http.post(`/swaps/${id}/complete`),
  submit: (desiredGroupIds) => http.post('/swaps', { desiredGroupIds }),
  withdraw: (id) => http.post(`/swaps/${id}/withdraw`),
};
