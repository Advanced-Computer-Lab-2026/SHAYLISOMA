import { submitMandatoryRemovalRequest } from '../services/mandatoryRemoval.service.js';

// REQ-64
export async function create(req, res) {
  const data = await submitMandatoryRemovalRequest(req.user, req.body);
  res.status(201).json({ data, message: 'Mandatory-course removal request submitted' });
}
