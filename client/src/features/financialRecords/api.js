import http from '../../api/http';
// REQ-97/98: read-only pagination. Owner identity never comes from query parameters.
export const financialRecordsApi = {
  mine: (page) => http.get('/extra-hours-financial-records/mine', { params: { page, limit: 20 } }),
  list: (page) => http.get('/extra-hours-financial-records', { params: { page, limit: 20 } }),
};
