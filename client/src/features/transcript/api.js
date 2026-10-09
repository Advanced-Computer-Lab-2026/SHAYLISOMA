import http from '../../api/http';

export const transcriptApi = {
  // REQ-54 + REQ-55
  mine: (academicYear = '') =>
    http.get('/transcripts/mine', {
      params: academicYear ? { academicYear } : {},
    }),

  // REQ-54 + REQ-55
  getById: (id, academicYear = '') =>
    http.get(`/transcripts/${id}`, {
      params: academicYear ? { academicYear } : {},
    }),

  // REQ-56
  downloadMine: (academicYear = '') =>
    http.get('/transcripts/mine/pdf', {
      params: academicYear ? { academicYear } : {},
      responseType: 'blob',
    }),

  // REQ-56
  downloadById: (id, academicYear = '') =>
    http.get(`/transcripts/${id}/pdf`, {
      params: academicYear ? { academicYear } : {},
      responseType: 'blob',
    }),
};
