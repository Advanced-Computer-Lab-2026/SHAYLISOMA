// REQ-57, REQ-58
import http from '../../api/http.js';

// REQ-57
export async function getMySchedulingPreferences() {
  const response = await http.get('/preferences/mine');
  return response.data;
}

// REQ-57
export async function saveMySchedulingPreferences(payload) {
  const response = await http.put('/preferences/mine', payload);
  return response.data;
}

// REQ-58
export async function getStudentSchedulingPreferences(studentId) {
  const response = await http.get(
    `/preferences/students/${studentId}`,
  );
  return response.data;
}