import http from '../../api/http';

export const scheduleHistoryApi = {
  list: (params) => http.get('/schedule-activities', { params }),
};
