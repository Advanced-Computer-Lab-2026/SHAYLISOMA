import * as advisorStudentsService from '../services/advisorStudents.service.js';

// REQ-50
export async function listAdvisingStudents(req, res) {
  const result = await advisorStudentsService.listAdvisingStudents(req.valid.query);
  res.json(result);
}