import {
  getMandatoryRemovalRequest,
  listMandatoryRemovalRequestAdvisors,
  listMandatoryRemovalRequests,
  submitMandatoryRemovalRequest,
} from '../services/mandatoryRemoval.service.js';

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

// REQ-64
export async function create(req, res) {
  const data = await submitMandatoryRemovalRequest(req.user, req.body);
  res.status(201).json({ data, message: 'Mandatory-course removal request submitted' });
}
