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
  ...advisingApi('/advising-schedules'),
};

export const scheduleCoverageApi = {
  ...advisingApi('/advisor-workload/schedule-coverage'),
  checkCoverage: (id) =>
    http.get(`/advisor-workload/schedule-coverage/${id}/access`, { cache: false }),
};

function advisingApi(base) {
  // Schedule state, versions, and temporary authorizations must be verified on the server.
  const get = (url) => http.get(url, { cache: false });
  return {
    advising: (id) => get(`${base}/${id}`),

    // REQ-62
    createAdvisingDraft: (id) => http.post(`${base}/${id}`, {}),

    // REQ-59 (Advisor, Coordinator and Administrator)
    advisingSummary: (id) => get(`${base}/${id}/summary`),

    // REQ-70
    eligibleCourses: (id) => get(`${base}/${id}/eligible-courses`),

    advisingOptions: (id) => get(`${base}/${id}/options`),
    editorOptions: (id) =>
      http.get(`${base}/${id}/options`, { cache: false, params: { view: 'editor' } }),

    saveAdvising: (id, input) => http.put(`${base}/${id}`, input),

    // Person 8 (Sprint 2): one action per request, each sends the draft version it was built on
    // REQ-71 / REQ-72
    addAdvisingCourse: (id, courseId, version) =>
      http.post(`${base}/${id}/courses`, { courseId, version }),
    removeAdvisingCourse: (id, courseId, version) =>
      http.delete(`${base}/${id}/courses/${courseId}`, { params: { version } }),
    // REQ-75
    advisingCourseSlots: (id, courseId) => get(`${base}/${id}/courses/${courseId}/slots`),
    // REQ-76 / REQ-77
    assignAdvisingSlot: (id, courseId, type, slotId, version) =>
      http.put(`${base}/${id}/courses/${courseId}/slots/${type}`, { slotId, version }),
    // REQ-78
    removeAdvisingSlot: (id, courseId, type, version) =>
      http.delete(`${base}/${id}/courses/${courseId}/slots/${type}`, {
        params: { version },
      }),
    // REQ-79
    advisingValidation: (id) => get(`${base}/${id}/validation`),
    // REQ-58 / REQ-70: score reads use the same direct or delegated scope as the draft.
    survivability: (id, add = []) =>
      http.get(`${base}/${id}/survivability`, {
        params: add.length ? { add: add.join(',') } : undefined,
        cache: false,
      }),
    // REQ-80 / REQ-81 / REQ-82
    markAdvisingReady: (id, version) => http.post(`${base}/${id}/ready`, { version }),
    processAdvising: (id, version) => http.post(`${base}/${id}/process`, { version }),
    reopenAdvising: (id, version, reason) => http.post(`${base}/${id}/reopen`, { version, reason }),
  };
}
