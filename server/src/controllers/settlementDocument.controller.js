import * as service from '../services/settlementDocument.service.js';
import { createSettlementDocumentPdf } from '../services/settlementDocument.pdf.service.js';
// REQ-94
export async function payment(req, res) {
  res.json({ data: await service.getPaymentReceipt(req.user, req.valid.params.id) });
}
export async function deferred(req, res) {
  res.json({ data: await service.getDeferredConfirmation(req.user, req.valid.params.id) });
}
export async function forRequest(req, res) {
  res.json({ data: await service.getRequestDocument(req.user, req.valid.params.requestId) });
}
function sendPdf(res, data, filename) {
  const buffer = createSettlementDocumentPdf(data);
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': 'attachment; filename="' + filename + '"',
    'Content-Length': buffer.length,
    'X-Content-Type-Options': 'nosniff',
  });
  res.send(buffer);
}
export async function paymentPdf(req, res) {
  const data = await service.getPaymentReceipt(req.user, req.valid.params.id);
  sendPdf(res, data, 'payment-receipt-' + req.valid.params.id + '.pdf');
}
export async function deferredPdf(req, res) {
  const data = await service.getDeferredConfirmation(req.user, req.valid.params.id);
  sendPdf(res, data, 'deferred-confirmation-' + req.valid.params.id + '.pdf');
}
