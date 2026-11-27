import http from '../../api/http';
// REQ-94: only resource identity is sent; server validates ownership and completion.
export const settlementDocumentsApi = {
  forRequest: (id) => http.get('/settlement-documents/requests/' + id),
  download: (document) =>
    http.get('/settlement-documents/' + document.resource + '/' + document._id + '/pdf', {
      responseType: 'blob',
    }),
};
