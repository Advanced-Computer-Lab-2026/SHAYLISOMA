import http from '../../api/http';

export const workflowDashboardApi = {
  list: (params) => http.get('/workflow-dashboard', { params }),
};
