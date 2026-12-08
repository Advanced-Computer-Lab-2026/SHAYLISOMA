import http from '../../api/http';

export const demandAnalyticsApi = {
  dashboard: (params) => http.get('/demand-analytics', { params, cache: false }),
  component: (offering, component, params) =>
    http.get(`/demand-analytics/offerings/${offering}/components/${component}`, {
      params,
      cache: false,
    }),
};
