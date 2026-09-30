import * as walletService from '../services/wallet.service.js';

// REQ-89 — always the logged-in student's own wallet (req.user._id), never one from the URL

export async function getMyBalance(req, res) {
  const wallet = await walletService.getMyBalance(req.user._id);
  res.json({ data: wallet });
}

export async function listMyTransactions(req, res) {
  const result = await walletService.listMyTransactions(req.user._id, req.valid.query);
  res.json(result);
}
