import * as service from '../services/extraHoursSettlement.service.js';
// REQ-90/91
export async function get(req, res) {
  res.json({ data: await service.settlementDetails(req.user, req.valid.params.id) });
}
export async function pay(req, res) {
  const data =
    req.body.method === 'WALLET'
      ? await service.payWithWallet(req.user, req.valid.params.id)
      : await service.startGateway(req.user, req.valid.params.id);
  res.json({ data });
}
export async function confirm(req, res) {
  res.json({ data: await service.confirmGateway(req.user, req.valid.params.id) });
}

// REQ-90/92
export async function defer(req, res) {
  res.json({ data: await service.deferToInstallment(req.user, req.valid.params.id) });
}
