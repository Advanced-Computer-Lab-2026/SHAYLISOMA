import http from '../../api/http';

export const demandAnalyticsApi = {
  dashboard: (params) => http.get('/demand-analytics', { params, cache: false }),
  component: (offering, component, params) =>
    http.get(`/demand-analytics/offerings/${offering}/components/${component}`, {
      params,
      cache: false,
    }),
  teachingTimes: (params) => http.get('/demand-analytics/teaching-times', { params, cache: false }),
  forecast: (params) => http.get('/demand-analytics/forecast', { params, cache: false }),
  recommendations: (params) =>
    http.get('/demand-analytics/recommendations', { params, cache: false }),
  report: (params) => http.get('/demand-analytics/report', { params, cache: false }),
  exportReport: (params) =>
    http.get('/demand-analytics/report/export', { params, cache: false, responseType: 'blob' }),
  preview: (offering, component, params, body) =>
    http.post(`/demand-analytics/offerings/${offering}/components/${component}/preview`, body, {
      params,
    }),
};
