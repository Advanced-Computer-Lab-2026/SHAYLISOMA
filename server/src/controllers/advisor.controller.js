import * as advisorService from '../services/advisor.service.js';
import * as advisorMembershipService from '../services/advisorMembership.service.js';

export async function listAdvisors(req, res) {
  res.json(await advisorService.listAdvisors(req.valid.query));
}

export async function lookupAdvisor(req, res) {
  res.json({ data: await advisorService.lookupAdvisor(req.valid.query.email) });
}

export async function addAdvisor(req, res) {
  const { advisor, message } = await advisorMembershipService.addAdvisorWithEmail(
    req.valid.params.id,
  );
  res.json({ data: advisor, message });
}

export async function removeAdvisor(req, res) {
  const { advisor, message } = await advisorMembershipService.removeAdvisorWithEmail(
    req.valid.params.id,
  );
  res.json({ data: advisor, message });
}
