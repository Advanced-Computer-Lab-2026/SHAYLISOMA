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
  myTutoringSessions: () => http.get('/tutoring-sessions/me'),
  createTutoringSession: (input) => http.post('/tutoring-sessions', input),
  tutoringRescheduleOptions: (id) => http.get(`/tutoring-sessions/${id}/reschedule-options`),
  rescheduleTutoringSession: (id, input) =>
    http.patch(`/tutoring-sessions/${id}/reschedule`, input),
  acceptRescheduleTutoringSession: (id, startsAt) =>
    http.patch(`/tutoring-sessions/${id}/reschedule/accept`, { startsAt }),
  rejectRescheduleTutoringSession: (id, reason = '') =>
    http.patch(`/tutoring-sessions/${id}/reschedule/reject`, { reason }),
  keepOriginalTutoringSession: (id) => http.patch(`/tutoring-sessions/${id}/reschedule/keep`),
  cancelTutoringSession: (id, reason = '') =>
    http.patch(`/tutoring-sessions/${id}/cancel`, { reason }),
  tutorSessions: () => http.get('/tutoring-sessions/tutor/me'),
  acceptTutoringRequest: (id) => http.patch(`/tutoring-sessions/${id}/accept`),
  declineTutoringRequest: (id, reason = '') =>
    http.patch(`/tutoring-sessions/${id}/decline`, { reason }),
  cancelTutorSession: (id, reason) =>
    http.patch(`/tutoring-sessions/${id}/tutor-cancel`, { reason }),
  completeTutoringSession: (id) => http.patch(`/tutoring-sessions/${id}/complete`),
  submitTutoringFeedback: (id, input) => http.post(`/tutoring-sessions/${id}/feedback`, input),
  advisorTutoringMonitoring: () => http.get('/tutoring-advising'),
  recommendTutoringCourse: (studentId, input) =>
    http.post(`/tutoring-advising/students/${studentId}/recommendations`, input),
  tutoringReport: (filters) => http.get('/tutoring-reports', { params: filters }),
  myTutoringContributions: () => http.get('/tutoring-reports/me'),
};
