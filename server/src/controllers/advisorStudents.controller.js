import * as advisorStudentsService from '../services/advisorStudents.service.js';

// REQ-50, REQ-51, REQ-52
export async function listAdvisingStudents(req, res) {
  const result = await advisorStudentsService.listAdvisingStudents(req.valid.query);
  res.json(result);
}

// REQ-52: options for the Advisor filter
export async function listAdvisorOptions(req, res) {
  const advisors = await advisorStudentsService.listAdvisorOptions(req.user._id);
  res.json({ data: advisors });
}

// REQ-53
export async function getAdvisingStudent(req, res) {
  const student = await advisorStudentsService.getAdvisingStudent(req.valid.params.id);
  res.json({ data: student });
}