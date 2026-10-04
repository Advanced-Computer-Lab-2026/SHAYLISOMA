import http from '../../api/http';

export const welcomeApi = {
  /** The current term's name and key dates; works without logging in. */
  keyDates: () => http.get('/public/key-dates', { skipAuthRedirect: true }),
};
