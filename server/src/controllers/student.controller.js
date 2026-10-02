import * as studentService from '../services/student.service.js';

export async function listAdvisors(_req, res) {
  const advisors = await studentService.listAdvisors();
  res.json({ data: advisors });
}

export async function listStudents(req, res) {
  const result = await studentService.listStudents(req.valid.query);
  res.json(result);
}
