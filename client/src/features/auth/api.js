import http from '../../api/http';
import { setTabToken } from '../../api/tabSession';

export async function waitForDevApi(signal) {
  const deadline = Date.now() + 30_000;
  while (!signal.aborted && Date.now() < deadline) {
    try {
      const { data } = await http.get('/health', { cache: false, signal, timeout: 2_000 });
      if (data?.db === 'connected') return;
    } catch (error) {
      if (error.status > 0 && error.status < 500) throw error;
    }
    if (!signal.aborted) await new Promise((resolve) => setTimeout(resolve, 750));
  }
  if (!signal.aborted) {
    throw new Error('The API is still starting. Try again when the server reports API ready.');
  }
}

export const authApi = {
  // REQ-1
  login: (email, password) =>
    http.post('/auth/login', { email, password }, { skipAuthRedirect: true }).then((res) => {
      setTabToken(res.data.tabToken); // this tab keeps its own account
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
