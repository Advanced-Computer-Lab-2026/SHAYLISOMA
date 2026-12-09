import * as coverage from '../services/graduationDelegation.service.js';
import * as service from '../services/graduationPlan.service.js';

export async function list(req, res) {
  res.json(await service.listPlans(req.user, req.valid.query));
}
export async function get(req, res) {
  res
    .set('Cache-Control', 'no-store')
    .json({ data: await service.getPlanDetails(req.valid.params.id, req.user) });
}
export async function advisors(req, res) {
  res.json({ data: await service.listPlanAdvisors(req.user) });
}
export async function decidePlan(req, res) {
  res.json({ data: await service.decidePlan(req.valid.params.id, req.body, req.user) });
}
export async function options(req, res) {
  res.json({ data: await service.options(req.valid.params.id, req.user) });
}
export async function create(req, res) {
  res.status(201).json({ data: await service.createPlan(req.body, req.user) });
}
export async function save(req, res) {
  res.json({ data: await service.savePlan(req.valid.params.id, req.body, req.user) });
}
export async function remove(req, res) {
  res.json({ data: await service.deletePlan(req.valid.params.id, req.body.version, req.user) });
}
export async function submit(req, res) {
  res.json({ data: await service.submitPlan(req.valid.params.id, req.body.version, req.user) });
}
export async function exits(req, res) {
  res.json(await service.listExitRequests(req.user, req.valid.query));
}
export async function exit(req, res) {
  res.json({ data: await service.getExitRequest(req.valid.params.id, req.user) });
}
export async function requestExit(req, res) {
  res.status(201).json({ data: await service.createExitRequest(req.body, req.user) });
}
export async function decideExit(req, res) {
  res.json({ data: await service.decideExitRequest(req.valid.params.id, req.body, req.user) });
}

export async function coverageOptions(req, res) {
  res
    .set('Cache-Control', 'no-store')
    .json({ data: await coverage.coverageOptions(req.valid.params.id, req.user) });
}
export async function giveCoverage(req, res) {
  res.json({ data: await coverage.giveCoverageConsent(req.valid.params.id, req.user, req.body) });
}
export async function withdrawCoverage(req, res) {
  res.json({ data: await coverage.withdrawCoverageConsent(req.valid.params.id, req.user) });
}
export async function delegatedOptions(req, res) {
  res
    .set('Cache-Control', 'no-store')
    .json({ data: await service.delegatedPlanOptions(req.valid.params.id, req.user) });
}
