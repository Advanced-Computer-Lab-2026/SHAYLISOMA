import {
  listMandatoryRemovalRequests,
  submitMandatoryRemovalRequest,
} from '../services/mandatoryRemoval.service.js';

// REQ-65
export async function list(req, res) {
  res.json(await listMandatoryRemovalRequests(req.valid.query));
}

// REQ-64
export async function create(req, res) {
  const data = await submitMandatoryRemovalRequest(req.user, req.body);
  res.status(201).json({ data, message: 'Mandatory-course removal request submitted' });
}
