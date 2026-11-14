import { deferredChargeService } from '../services/deferredCharge.service.js';
// REQ-92
export async function preview(req, res) {
  res.json({ data: await deferredChargeService.preview(req.user, req.valid.params.requestId) });
}
// REQ-92: deliberately not a paid receipt.
export async function confirm(req, res) {
  const data = await deferredChargeService.confirm(req.user, req.valid.params.requestId, req.body);
  res
    .status(201)
    .json({ data, message: 'Deferral confirmed. Approved hours and courses are active' });
}
