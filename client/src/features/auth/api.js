import http from '../../api/http';
import { setTabToken } from '../../api/tabSession';

export const authApi = {
  // REQ-1
  login: (email, password) =>
    http.post('/auth/login', { email, password }, { skipAuthRedirect: true }).then((res) => {
      setTabToken(res.data.tabToken); // development only: this tab keeps its own account
      return res.data.user;
    }),
  // REQ-3
  logout: () => http.post('/auth/logout', null, { skipAuthRedirect: true }),
  me: () => http.get('/auth/me', { skipAuthRedirect: true }).then((res) => res.data.user),
  // REQ-2
  forgotPassword: (email) =>
    http.post('/auth/forgot-password', { email }, { skipAuthRedirect: true }),
  resetPassword: ({ email, otp, newPassword }) =>
    http.post('/auth/reset-password', { email, otp, newPassword }, { skipAuthRedirect: true }),
};
