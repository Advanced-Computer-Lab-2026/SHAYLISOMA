import http from '../../api/http';

export const homeApi = {
  get: () => http.get('/home'),
};
