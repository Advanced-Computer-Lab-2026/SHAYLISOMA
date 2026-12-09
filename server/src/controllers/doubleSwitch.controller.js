import * as doubleSwitch from '../services/doubleSwitch.service.js';

export async function list(req, res) {
  res.json({ data: await doubleSwitch.listDoubleSwitches(req.user) });
}

export async function get(req, res) {
  res.json({ data: await doubleSwitch.getDoubleSwitch(req.user, req.valid.params.id) });
}

export async function comparison(req, res) {
  res.json({
    data: await doubleSwitch.getDoubleSwitch(req.user, req.valid.params.id, { comparison: true }),
  });
}

export async function accept(req, res) {
  res.json({
    data: await doubleSwitch.respondToDoubleSwitch(req.user, req.valid.params.id, 'accept'),
  });
}

export async function decline(req, res) {
  res.json({
    data: await doubleSwitch.respondToDoubleSwitch(req.user, req.valid.params.id, 'decline'),
  });
}
