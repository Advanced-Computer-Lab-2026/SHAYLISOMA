import {
  listMySwapRequests,
  listEligibleSwapRequests,
  acceptSwapRequest,
  confirmSwapRequest,
  declineSwapAcceptance,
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

// REQ-37, step 1: ask to take a request (the requester still has to confirm)
export async function accept(req, res) {
  res.json({
    data: await acceptSwapRequest(req.user, req.valid.params.id),
    message: 'Sent. The swap happens when the other student confirms',
  });
}

// REQ-37, step 2: the requester confirms and the schedules trade places
export async function confirm(req, res) {
  res.json({
    data: await confirmSwapRequest(req.user, req.valid.params.id),
    message: 'Schedule swap completed',
  });
}

export async function decline(req, res) {
  res.json({
    data: await declineSwapAcceptance(req.user, req.valid.params.id),
    message: 'Pending swap cancelled',
  });
}

export async function withdraw(req, res) {
  res.json({
    data: await withdrawSwapRequest(req.user, req.valid.params.id),
    message: 'Swap request withdrawn',
  });
}
