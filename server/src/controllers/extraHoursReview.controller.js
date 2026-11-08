import * as service from '../services/extraHoursReview.service.js';

export async function list(req, res) {
  res.json(await service.filterExtraHoursRequests(req.user, req.valid.query));
}
export async function advisors(req, res) {
  res.json({ data: await service.getRequestingAdvisors(req.user) });
}
export async function get(req, res) {
  res.json({ data: await service.getReviewRequest(req.user, req.valid.params.id) });
}
export async function decide(req, res) {
  const data = await service.decideExtraHoursRequest(req.user, req.valid.params.id, req.body);
  res.json({
    data,
    message:
      req.body.decision === 'APPROVED'
        ? 'Extra-hours request approved'
        : 'Extra-hours request rejected',
  });
}
export async function mine(req, res) {
  res.json(await service.listApprovedExtraHours(req.user, req.valid.query));
}
export async function mineById(req, res) {
  res.json({ data: await service.getApprovedExtraHours(req.user, req.valid.params.id) });
}

// REQ-90
export async function selectSettlementOption(req, res) {
  const data = await service.selectSettlementOption(req.user, req.valid.params.id, req.body);
  res.json({
    data,
    message: 'Settlement option saved. Payment or deferral confirmation is still required',
  });
}
