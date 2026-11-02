import {
  listMySwapRequests,
  submitSwapRequest,
  withdrawSwapRequest,
} from '../services/swap.service.js';

export async function create(req, res) {
  res
    .status(201)
    .json({ data: await submitSwapRequest(req.user, req.body), message: 'Swap request submitted' });
}

export async function mine(req, res) {
  res.json({ data: await listMySwapRequests(req.user) });
}

export async function withdraw(req, res) {
  res.json({
    data: await withdrawSwapRequest(req.user, req.valid.params.id),
    message: 'Swap request withdrawn',
  });
}
