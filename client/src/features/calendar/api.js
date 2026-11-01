import http from '../../api/http';

export const calendarApi = {
  status: () => http.get('/calendar-connections/google'),
  connect: () => http.post('/calendar-connections/google/connect', {}),
  sync: () => http.post('/calendar-connections/google/sync', {}, { timeout: 120_000 }),
  disconnect: () => http.delete('/calendar-connections/google', { data: {} }),
};
