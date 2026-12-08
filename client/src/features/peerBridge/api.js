import http from '../../api/http';

export const peerBridgeApi = {
  eligibleStudents: () => http.get('/tutor-eligibility'),
  myEligibility: () => http.get('/tutor-eligibility/me'),
  settings: () => http.get('/tutoring-settings'),
  updateSettings: (input) => http.patch('/tutoring-settings', input),
  tutorProfile: () => http.get('/tutor-profiles/me'),
  volunteer: (input) => http.put('/tutor-profiles/me', input),
  stopVolunteering: () => http.delete('/tutor-profiles/me'),
  tutoringRecommendations: () => http.get('/tutoring-recommendations'),
  tutorMatches: (courseId, duration) =>
    http.get('/tutor-matches', { params: { courseId, duration } }),
};
