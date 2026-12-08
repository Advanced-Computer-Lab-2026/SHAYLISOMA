import * as peerBridgeService from './peerBridge.service.js';
import * as recommendationService from './peerBridge.recommendation.service.js';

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

export async function getMyTutorProfile(req, res) {
  res.json({ data: await peerBridgeService.getMyTutorProfile(req.user._id) });
}

export async function volunteerAsTutor(req, res) {
  const profile = await peerBridgeService.volunteerAsTutor(req.user._id, req.valid.body);
  res.status(201).json({ data: profile, message: 'Your tutor profile is saved' });
}

export async function stopVolunteering(req, res) {
  res.json({
    data: await peerBridgeService.stopVolunteering(req.user._id),
    message: 'You stopped volunteering as a tutor',
  });
}

export async function getTutoringRecommendations(req, res) {
  res.json({ data: await recommendationService.recommendCourses(req.user._id) });
}

export async function findTutorMatches(req, res) {
  res.json({
    data: await recommendationService.findTutorMatches(
      req.user._id,
      req.valid.query.courseId,
      req.valid.query.duration,
    ),
  });
}
