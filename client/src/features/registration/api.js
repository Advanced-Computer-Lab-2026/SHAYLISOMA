import http from '../../api/http';

export const registrationApi = {
  mine: () => http.get('/registrations/mine'),
};
