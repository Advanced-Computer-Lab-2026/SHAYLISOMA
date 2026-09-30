import http from '../../api/http';

// REQ-89 — resolves with the API envelope ({ data, meta? })
export const walletApi = {
  getBalance: () => http.get('/wallet'),
  listTransactions: ({ page = 1, limit = 20 } = {}) =>
    http.get('/wallet/transactions', { params: { page, limit } }),
};
