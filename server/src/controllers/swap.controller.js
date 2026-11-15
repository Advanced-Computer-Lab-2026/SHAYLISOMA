import {
  listMySwapRequests,
  listEligibleSwapRequests,
  completeSwapRequest,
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

// REQ-36
export async function eligible(req, res) {
  res.json({ data: await listEligibleSwapRequests(req.user) });
}

// REQ-37
export async function complete(req, res) {
  res.json({
    data: await completeSwapRequest(req.user, req.valid.params.id),
    message: 'Schedule swap completed',
  });
}

export async function withdraw(req, res) {
  res.json({
    data: await withdrawSwapRequest(req.user, req.valid.params.id),
    message: 'Swap request withdrawn',
  });
}
