import http from '../../api/http';

export const authApi = {
  // REQ-1
  login: (email, password) =>
    http
      .post('/auth/login', { email, password }, { skipAuthRedirect: true })
      .then((res) => res.data.user),
  // REQ-3
  logout: () => http.post('/auth/logout', null, { skipAuthRedirect: true }),
  me: () => http.get('/auth/me', { skipAuthRedirect: true }).then((res) => res.data.user),
};
