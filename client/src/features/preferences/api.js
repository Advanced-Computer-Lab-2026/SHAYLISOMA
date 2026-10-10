// REQ-57, REQ-58
// Each call resolves with the API envelope ({ data, message? }), like every other feature api
import http from '../../api/http.js';

// REQ-57: { data: { term, preference } }
export const getMySchedulingPreferences = () => http.get('/preferences/mine');

// REQ-57: { data: preference, message }
export const saveMySchedulingPreferences = (payload) => http.put('/preferences/mine', payload);

// REQ-58: { data: { student, term, preference } }
export const getStudentSchedulingPreferences = (studentId) =>
  http.get(`/preferences/students/${studentId}`);
