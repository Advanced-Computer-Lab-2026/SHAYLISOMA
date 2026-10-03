import http from '../../api/http';

export const offeringsApi = {
  list: (params) => http.get('/course-offerings', { params }),
  getById: (id) => http.get(`/course-offerings/${id}`),
};
