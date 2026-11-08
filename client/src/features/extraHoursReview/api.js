import http from '../../api/http';

// REQ-86–88: independent API calls leave the REQ-83–85 client unchanged.
const params = (query) =>
  Object.fromEntries(
    Object.entries(query).filter(([, value]) => value !== '' && value !== undefined),
  );
export const extraHoursReviewApi = {
  list: (query) => http.get('/extra-hours-review', { params: params(query) }),
  advisors: () => http.get('/extra-hours-review/advisors'),
  get: (id) => http.get(`/extra-hours-review/${id}`),
  decide: (id, body) => http.post(`/extra-hours-review/${id}/decide`, body),
  mine: (query) => http.get('/extra-hours-review/mine', { params: params(query) }),
  // REQ-90
  selectSettlementOption: (id, settlementOption) =>
    http.post(`/extra-hours-review/mine/${id}/select-settlement-option`, { settlementOption }),
  mineById: (id) => http.get(`/extra-hours-review/mine/${id}`),
};
