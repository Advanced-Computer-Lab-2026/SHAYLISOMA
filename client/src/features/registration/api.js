import http from '../../api/http';

export const registrationApi = {
  mine: () => http.get('/registrations/mine'),
  details: (id) => http.get(`/registrations/mine/courses/${id}`),
  eligibleGroups: () => http.get('/registrations/mine/eligible-swap-groups'),
  processedSchedule: () => http.get('/registrations/mine/processed-schedule'),
};
