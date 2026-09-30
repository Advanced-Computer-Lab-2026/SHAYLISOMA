import http from '../../api/http';

export const profileApi = {
  // REQ-4: resolves with the API envelope { data } so pages can use it with useFetch
  getMine: () => http.get('/users/me'),
};
