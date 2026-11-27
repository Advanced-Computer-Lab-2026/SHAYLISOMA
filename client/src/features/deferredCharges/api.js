import http from '../../api/http';
// REQ-92
export const deferredChargesApi = {
  preview: (requestId) => http.get('/deferred-charges/requests/' + requestId + '/preview'),
  confirm: (requestId, preview) =>
    http.post('/deferred-charges/requests/' + requestId + '/confirm', {
      installmentId: preview.installment._id,
      previewVersion: preview.previewVersion,
    }),
};
