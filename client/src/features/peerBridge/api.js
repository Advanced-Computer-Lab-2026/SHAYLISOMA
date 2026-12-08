import http from '../../api/http';

export const peerBridgeApi = {
  eligibleStudents: () => http.get('/tutor-eligibility'),
  myEligibility: () => http.get('/tutor-eligibility/me'),
  settings: () => http.get('/tutoring-settings'),
  updateSettings: (input) => http.patch('/tutoring-settings', input),
};
