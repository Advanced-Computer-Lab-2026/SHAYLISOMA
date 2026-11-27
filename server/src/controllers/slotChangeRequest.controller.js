import * as slotChangeRequestService from '../services/slotChangeRequest.service.js';

export async function options(req, res) {
  res.json({ data: await slotChangeRequestService.getSubmissionOptions(req.user) });
}

export async function create(req, res) {
  const data = await slotChangeRequestService.createSlotChangeRequest(req.user, req.body);
  res.status(201).json({ data, message: 'Slot-change request submitted' });
}

export async function list(req, res) {
  res.json(await slotChangeRequestService.listSlotChangeRequests(req.user, req.valid.query));
}

export async function details(req, res) {
  res.json({
    data: await slotChangeRequestService.getSlotChangeRequest(req.user, req.valid.params.id),
  });
}

export async function withdraw(req, res) {
  const data = await slotChangeRequestService.withdrawSlotChangeRequest(
    req.user,
    req.valid.params.id,
  );
  res.json({ data, message: 'Slot-change request withdrawn' });
}

export async function listStaff(req, res) {
  res.json(await slotChangeRequestService.listStaffSlotChangeRequests(req.user, req.valid.query));
}

export async function staffOptions(req, res) {
  res.json({ data: await slotChangeRequestService.getStaffFilterOptions(req.user) });
}

export async function staffDetails(req, res) {
  res.json({
    data: await slotChangeRequestService.getStaffSlotChangeRequest(req.user, req.valid.params.id),
  });
}

export async function comparison(req, res) {
  res.json({
    data: await slotChangeRequestService.getSlotChangeComparison(req.user, req.valid.params.id),
  });
}

// REQ-48
export async function approve(req, res) {
  res.json({
    data: await slotChangeRequestService.decideSlotChangeRequest(
      req.user,
      req.valid.params.id,
      req.body,
      true,
    ),
    message: 'Slot-change request approved',
  });
}

// REQ-48
export async function reject(req, res) {
  res.json({
    data: await slotChangeRequestService.decideSlotChangeRequest(
      req.user,
      req.valid.params.id,
      req.body,
      false,
    ),
    message: 'Slot-change request rejected',
  });
}
