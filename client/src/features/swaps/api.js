import http from '../../api/http';

export const swapApi = {
  mine: () => http.get('/swaps/mine'),
  eligible: () => http.get('/swaps/eligible'),
  // A swap takes two steps: a matching student asks (accept), the requester confirms
  accept: (id) => http.post(`/swaps/${id}/accept`),
  confirm: (id) => http.post(`/swaps/${id}/confirm`),
  decline: (id) => http.post(`/swaps/${id}/decline`),
  submit: (desiredGroupIds) => http.post('/swaps', { desiredGroupIds }),
  withdraw: (id) => http.post(`/swaps/${id}/withdraw`),
};
