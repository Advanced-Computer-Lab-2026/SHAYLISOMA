import { getWorkflowDashboard } from '../services/workflowDashboard.service.js';

// REQ-122
export async function list(req, res) {
  res.json(await getWorkflowDashboard(req.valid.query));
}
