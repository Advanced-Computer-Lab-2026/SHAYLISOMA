import http from '../../api/http';

export const scheduleHistoryApi = {
  list: (params) => http.get('/schedule-activities', { params }),
  // REQ-123: weekly statistics aggregate every activity in the week, not only one API page.
  async listAll(params) {
    const rows = [];
    let page = 1;
    let total = Infinity;
    let meta = null;

    while (rows.length < total) {
      const response = await http.get('/schedule-activities', {
        params: { ...params, page, limit: 100 },
      });
      rows.push(...response.data);
      meta = response.meta;
      total = response.meta?.total ?? rows.length;
      page += 1;
    }

    return { data: rows, meta: { ...meta, total } };
  },
};
