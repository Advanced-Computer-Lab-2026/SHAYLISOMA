import http from '../../api/http';

export const schedulesApi = {
  mine: () => http.get('/schedules/mine'),
  // Sprint 3 · Survivability score of the student's own schedule
  mySurvivability: () => http.get('/schedules/mine/survivability', { cache: false }),
  studentSurvivability: (id) =>
    http.get(`/schedules/students/${id}/survivability`, { cache: false }),
  get: (id) => http.get(`/schedules/students/${id}`),
  students: (query) =>
    http.get('/schedules/students', {
      params: Object.fromEntries(
        Object.entries(query).filter(([, v]) => v !== '' && v !== undefined),
      ),
    }),
  assign: (input) => http.post('/schedules/assign', input),

  advising: (id) => http.get(`/advising-schedules/${id}`),

  // REQ-62
  createAdvisingDraft: (id) => http.post(`/advising-schedules/${id}`, {}),

  // REQ-59 (Advisor, Coordinator and Administrator)
  advisingSummary: (id) => http.get(`/advising-schedules/${id}/summary`),

  // REQ-70
  eligibleCourses: (id) => http.get(`/advising-schedules/${id}/eligible-courses`),

  advisingOptions: (id) => http.get(`/advising-schedules/${id}/options`),

  saveAdvising: (id, input) => http.put(`/advising-schedules/${id}`, input),

  // Person 8 (Sprint 2): one action per request, each sends the draft version it was built on
  // REQ-71 / REQ-72
  addAdvisingCourse: (id, courseId, version) =>
    http.post(`/advising-schedules/${id}/courses`, { courseId, version }),
  removeAdvisingCourse: (id, courseId, version) =>
    http.delete(`/advising-schedules/${id}/courses/${courseId}`, { params: { version } }),
  // REQ-75
  advisingCourseSlots: (id, courseId) =>
    http.get(`/advising-schedules/${id}/courses/${courseId}/slots`),
  // REQ-76 / REQ-77
  assignAdvisingSlot: (id, courseId, type, slotId, version) =>
    http.put(`/advising-schedules/${id}/courses/${courseId}/slots/${type}`, { slotId, version }),
  // REQ-78
  removeAdvisingSlot: (id, courseId, type, version) =>
    http.delete(`/advising-schedules/${id}/courses/${courseId}/slots/${type}`, {
      params: { version },
    }),
  // REQ-79
  advisingValidation: (id) => http.get(`/advising-schedules/${id}/validation`),
  // Sprint 3 · Survivability score of the draft; `add` = course ids to try ("what if")
  survivability: (id, add = []) =>
    http.get(`/advising-schedules/${id}/survivability`, {
      params: add.length ? { add: add.join(',') } : undefined,
      cache: false,
    }),
  // REQ-80 / REQ-81 / REQ-82
  markAdvisingReady: (id, version) => http.post(`/advising-schedules/${id}/ready`, { version }),
  processAdvising: (id, version) => http.post(`/advising-schedules/${id}/process`, { version }),
  reopenAdvising: (id, version, reason) =>
    http.post(`/advising-schedules/${id}/reopen`, { version, reason }),
};
