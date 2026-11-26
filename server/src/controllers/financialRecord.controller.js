import * as service from '../services/financialRecord.service.js';
import {
  reverseFinancialRecord,
  listPendingReversals,
  declineReversal,
} from '../services/financialReversal.service.js';
// REQ-97
export async function mine(req, res) {
  res.json(await service.listMyFinancialHistory(req.user, req.valid.query));
}
// REQ-98
export async function list(req, res) {
  res.json(await service.listFinancialRecords(req.user, req.valid.query));
}

// REQ-101
export async function details(req, res) {
  const { resource, id } = req.valid.params;
  res.json({ data: await service.getFinancialRecord(req.user, resource, id) });
}

// REQ-102
export async function reverse(req, res) {
  const { resource, id } = req.valid.params;
  const data = await reverseFinancialRecord(req.user, resource, id, req.body);
  res.json({ data, message: 'Charge reversed' });
}

// REQ-120
export async function pendingReversals(req, res) {
  res.json({ data: await listPendingReversals(req.user) });
}

export async function decline(req, res) {
  const { resource, id } = req.valid.params;
  const data = await declineReversal(req.user, resource, id, req.body);
  res.json({ data, message: 'Reversal request declined' });
}
