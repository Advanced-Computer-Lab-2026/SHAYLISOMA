import * as studentService from '../services/student.service.js';
import * as advisorAssignmentService from '../services/advisorAssignment.service.js';

// REQ-14
export async function assignAdvisor(req, res) {
  const student = await advisorAssignmentService.assignAdvisor(
    req.valid.params.id,
    req.body.advisorId,
  );
  res.json({ data: student, message: 'Advisor assigned' });
}

export async function listAdvisors(_req, res) {
  const advisors = await studentService.listAdvisors();
  res.json({ data: advisors });
}

export async function listStudents(req, res) {
  const result = await studentService.listStudents(req.valid.query);
  res.json(result);
}

export async function getStudent(req, res) {
  const student = await studentService.getStudent(req.valid.params.id);
  res.json({ data: student });
}
