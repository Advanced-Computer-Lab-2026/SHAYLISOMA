import * as templates from '../services/scheduleTemplate.service.js';

export async function list(req, res) {
  res.json(await templates.listTemplates(req.valid.query));
}
export async function options(req, res) {
  res.json({ data: await templates.templateOptions(req.valid.query) });
}
export async function get(req, res) {
  res.json({ data: await templates.getTemplate(req.valid.params.id) });
}
export async function create(req, res) {
  res
    .status(201)
    .json({ data: await templates.createTemplate(req.body), message: 'Schedule template created' });
}
export async function update(req, res) {
  res.json({
    data: await templates.updateTemplate(req.valid.params.id, req.body),
    message: 'Schedule template updated',
  });
}
export async function publish(req, res) {
  res.json({
    data: await templates.publishTemplate(req.valid.params.id),
    message: 'Schedule template published',
  });
}
export async function unpublish(req, res) {
  res.json({
    data: await templates.unpublishTemplate(req.valid.params.id),
    message: 'Template unpublished. Existing student schedules are preserved',
  });
}
