// Owner: Person 6 (Course offerings) — Reqs 22–27
import * as courseOfferingService from '../services/courseOffering.service.js';

export async function create(req, res) {
  const offering = await courseOfferingService.createOffering(req.body);
  res.status(201).json({ data: offering, message: 'Course offering created' });
}

export async function list(req, res) {
  res.json(await courseOfferingService.listOfferings(req.valid.query));
}

export async function get(req, res) {
  res.json({ data: await courseOfferingService.getOffering(req.params.id) });
}

export async function update(req, res) {
  const offering = await courseOfferingService.updateOffering(req.params.id, req.body, {
    ifMatch: req.get('If-Match'),
  });
  res.json({ data: offering, message: 'Course offering updated' });
}

export async function updateSlot(req, res) {
  const slot = await courseOfferingService.updateSlot(req.params.slotId, req.body);
  res.json({ data: slot, message: 'Slot updated' });
}

export async function remove(req, res) {
  const result = await courseOfferingService.deleteOffering(req.params.id);
  res.json({ data: result, message: 'Course offering deleted' });
}

export async function removeSlot(req, res) {
  const result = await courseOfferingService.deleteSlot(req.params.slotId);
  res.json({ data: result, message: 'Slot deleted' });
}
