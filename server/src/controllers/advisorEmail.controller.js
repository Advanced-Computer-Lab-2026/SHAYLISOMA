import * as advisorEmailService from '../services/advisorEmail.service.js';

export async function listEmails(req, res) {
  res.json(await advisorEmailService.listAdvisorEmails(req.user._id, req.valid.query));
}

export async function getEmail(req, res) {
  const email = await advisorEmailService.getAdvisorEmail(req.user._id, req.valid.params.id);
  res.json({ data: email });
}
