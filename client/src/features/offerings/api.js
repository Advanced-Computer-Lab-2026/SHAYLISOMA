import http from '../../api/http';

export const offeringsApi = {
  list: (params) => http.get('/course-offerings', { params }),
  /** Every offering matching `params` (one request per 100, the server's largest page). */
  listAll: async (params = {}) => {
    const first = await offeringsApi.list({ ...params, page: 1, limit: 100 });
    const pages = Math.ceil((first.meta?.total ?? 0) / 100);
    const rest = await Promise.all(
      Array.from({ length: Math.max(0, pages - 1) }, (_, i) =>
        offeringsApi.list({ ...params, page: i + 2, limit: 100 }),
      ),
    );
    return { ...first, data: [first, ...rest].flatMap((page) => page.data ?? []) };
  },
  getById: (id) => http.get(`/course-offerings/${id}`),
  create: (data) => http.post('/course-offerings', data),
  update: (id, data, updatedAt) =>
    http.patch(`/course-offerings/${id}`, data, {
      headers: updatedAt ? { 'If-Match': `"${updatedAt}"` } : undefined,
    }),
  updateSlot: (slotId, data) => http.patch(`/course-offerings/slots/${slotId}`, data),
  deleteOffering: (id) => http.delete(`/course-offerings/${id}`),
  deleteSlot: (slotId) => http.delete(`/course-offerings/slots/${slotId}`),
};
