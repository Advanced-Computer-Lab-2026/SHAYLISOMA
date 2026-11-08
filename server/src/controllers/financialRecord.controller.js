import * as service from '../services/financialRecord.service.js';
// REQ-97
export async function mine(req, res) {
  res.json(await service.listMyFinancialHistory(req.user, req.valid.query));
}
// REQ-98
export async function list(req, res) {
  res.json(await service.listFinancialRecords(req.user, req.valid.query));
}
