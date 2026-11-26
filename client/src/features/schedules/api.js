import http from '../../api/http';

export const schedulesApi = {
  mine: () => http.get('/schedules/mine'),
  get: (id) => http.get(`/schedules/students/${id}`),
  students: (query) =>
    http.get('/schedules/students', {
      params: Object.fromEntries(
        Object.entries(query).filter(
          ([, v]) => v !== '' && v !== undefined,
        ),
      ),
    }),
  assign: (input) => http.post('/schedules/assign', input),

  advising: (id) =>
    http.get(`/advising-schedules/${id}`),

  // REQ-62
  createAdvisingDraft: (id) =>
    http.post(`/advising-schedules/${id}`, {}),

  // REQ-59 (Advisor, Coordinator and Administrator)
  advisingSummary: (id) =>
    http.get(`/advising-schedules/${id}/summary`),

  // REQ-70
  eligibleCourses: (id) =>
    http.get(`/advising-schedules/${id}/eligible-courses`),

  advisingOptions: (id) =>
    http.get(`/advising-schedules/${id}/options`),

  saveAdvising: (id, input) =>
    http.put(`/advising-schedules/${id}`, input),
};