import {
  requestFinancialReversal,
  listAdvisorReversals,
} from '../services/financialReversal.service.js';
import * as service from '../services/extraHours.service.js';

export async function create(req, res) {
  const request = await service.createExtraHoursRequest(req.user, req.body);
  res.status(201).json({ data: request, message: 'Extra-hours request submitted' });
}
export async function options(req, res) {
  res.json({ data: await service.getExtraHoursOptions(req.user, req.valid.query.studentId) });
}
export async function list(req, res) {
  res.json(await service.listExtraHoursRequests(req.user, req.valid.query));
}
export async function get(req, res) {
  res.json({ data: await service.getExtraHoursRequest(req.user, req.valid.params.id) });
}

export async function requestReversal(req, res) {
  const data = await requestFinancialReversal(req.user, req.valid.params.id, req.body);
  res.status(201).json({ data, message: 'Reversal request submitted' });
}

export async function reversalOptions(req, res) {
  res.json({ data: await listAdvisorReversals(req.user) });
}
