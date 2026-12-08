import * as peerBridgeService from './peerBridge.service.js';

export async function listEligibleStudents(_req, res) {
  res.json({ data: await peerBridgeService.listEligibleStudents() });
}

export async function getMyEligibility(req, res) {
  res.json({ data: await peerBridgeService.getMyEligibility(req.user._id) });
}

export async function getSettings(_req, res) {
  res.json({ data: await peerBridgeService.getSettings() });
}

export async function updateSettings(req, res) {
  const settings = await peerBridgeService.updateSettings(req.valid.body);
  res.json({ data: settings, message: 'PeerBridge criteria updated' });
}
