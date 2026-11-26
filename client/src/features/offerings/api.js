import http from '../../api/http';

export const offeringsApi = {
  list: (params) => http.get('/course-offerings', { params }),
  getById: (id) => http.get(`/course-offerings/${id}`),
  create: (data) => http.post('/course-offerings', data),
  update: (id, data) => http.patch(`/course-offerings/${id}`, data),
  updateSlot: (slotId, data) => http.patch(`/course-offerings/slots/${slotId}`, data),
  deleteOffering: (id) => http.delete(`/course-offerings/${id}`),
  deleteSlot: (slotId) => http.delete(`/course-offerings/slots/${slotId}`),
};
