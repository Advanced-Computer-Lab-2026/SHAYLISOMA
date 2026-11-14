import * as service from '../services/extraHoursHistory.service.js';

export async function list(req, res) {
  res.json(await service.listRequestHistory(req.user, req.valid.query));
}
export async function get(req, res) {
  res.json({ data: await service.getRequestHistory(req.user, req.valid.params.id) });
}
export async function withdraw(req, res) {
  res.json({
    data: await service.withdrawRequest(req.user, req.valid.params.id),
    message: 'Extra-hours request withdrawn',
  });
}
