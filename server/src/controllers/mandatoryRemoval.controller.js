import {
  getMandatoryRemovalRequest,
  decideMandatoryRemovalRequest,
  listMandatoryRemovalRequestAdvisors,
  listMandatoryRemovalRequests,
  submitMandatoryRemovalRequest,
} from '../services/mandatoryRemoval.service.js';
import { REQUEST_STATUSES } from '../constants/enums.js';

// REQ-67: choices correspond to persisted request submitters.
export async function listRequestAdvisors(_req, res) {
  res.json({ data: await listMandatoryRemovalRequestAdvisors() });
}

// REQ-65
export async function list(req, res) {
  res.json(await listMandatoryRemovalRequests(req.valid.query));
}

// REQ-68
export async function getById(req, res) {
  res.json({ data: await getMandatoryRemovalRequest(req.valid.params.id) });
}

// REQ-69
export async function decide(req, res) {
  const data = await decideMandatoryRemovalRequest(req.valid.params.id, req.user, req.valid.body);
  const message =
    data.status === REQUEST_STATUSES.APPROVED
      ? 'Mandatory-course removal request approved successfully.'
      : 'Mandatory-course removal request rejected successfully.';
  res.json({ data, message });
}

// REQ-64
export async function create(req, res) {
  const data = await submitMandatoryRemovalRequest(req.user, req.body);
  res.status(201).json({ data, message: 'Mandatory-course removal request submitted' });
}
