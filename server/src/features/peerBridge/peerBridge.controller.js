import * as peerBridgeService from './peerBridge.service.js';
import * as recommendationService from './peerBridge.recommendation.service.js';
import * as sessionService from './peerBridge.session.service.js';
import * as advisorService from './peerBridge.advisor.service.js';
import * as reportService from './peerBridge.report.service.js';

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

export async function createTutoringSession(req, res) {
  res.status(201).json({
    data: await sessionService.createSession(req.user._id, req.valid.body),
    message: 'Tutoring request sent',
  });
}

export async function listMyTutoringSessions(req, res) {
  res.json({ data: await sessionService.listStudentSessions(req.user._id) });
}

export async function getTutoringRescheduleOptions(req, res) {
  res.json({
    data: await sessionService.getRescheduleOptions(
      req.user._id,
      req.valid.params.sessionId,
    ),
  });
}

export async function rescheduleTutoringSession(req, res) {
  res.json({
    data: await sessionService.rescheduleSession(
      req.user._id,
      req.valid.params.sessionId,
      req.valid.body,
    ),
    message: 'Your suggested times were sent to the tutor',
  });
}

export async function acceptRescheduleTutoringSession(req, res) {
  res.json({
    data: await sessionService.acceptReschedule(
      req.user._id,
      req.valid.params.sessionId,
      req.valid.body.startsAt,
    ),
    message: 'Suggested time accepted',
  });
}

export async function rejectRescheduleTutoringSession(req, res) {
  res.json({
    data: await sessionService.rejectReschedule(
      req.user._id,
      req.valid.params.sessionId,
      req.valid.body.reason,
    ),
    message: 'Suggested times declined; the original session remains scheduled',
  });
}

export async function keepOriginalTutoringSession(req, res) {
  res.json({
    data: await sessionService.keepOriginalSession(
      req.user._id,
      req.valid.params.sessionId,
    ),
    message: 'The original session time is kept',
  });
}

export async function cancelMyTutoringSession(req, res) {
  res.json({
    data: await sessionService.cancelStudentSession(
      req.user._id,
      req.valid.params.sessionId,
      req.valid.body.reason,
    ),
    message: 'Tutoring session cancelled',
  });
}

export async function listTutorSessions(req, res) {
  res.json({ data: await sessionService.listTutorSessions(req.user._id) });
}

export async function acceptTutoringRequest(req, res) {
  res.json({
    data: await sessionService.acceptRequest(req.user._id, req.valid.params.sessionId),
    message: 'Tutoring request accepted',
  });
}

export async function declineTutoringRequest(req, res) {
  res.json({
    data: await sessionService.declineRequest(
      req.user._id,
      req.valid.params.sessionId,
      req.valid.body.reason,
    ),
    message: 'Tutoring request declined',
  });
}

export async function cancelTutorTutoringSession(req, res) {
  res.json({
    data: await sessionService.cancelTutorSession(
      req.user._id,
      req.valid.params.sessionId,
      req.valid.body.reason,
    ),
    message: 'Tutoring session cancelled',
  });
}

export async function completeTutoringSession(req, res) {
  res.json({
    data: await sessionService.completeSession(req.user._id, req.valid.params.sessionId),
    message: 'Session marked completed',
  });
}

export async function submitTutoringFeedback(req, res) {
  res.status(201).json({
    data: await sessionService.submitFeedback(
      req.user._id,
      req.valid.params.sessionId,
      req.valid.body,
    ),
    message: 'Feedback submitted',
  });
}

export async function listAdvisorTutoringMonitoring(req, res) {
  res.json({ data: await advisorService.listAdvisorMonitoring(req.user._id) });
}

export async function recommendCourseToStudent(req, res) {
  res.status(201).json({
    data: await advisorService.recommendCourse(
      req.user._id,
      req.valid.params.studentId,
      req.valid.body,
    ),
    message: 'Tutoring recommendation sent to the student',
  });
}

// REQ-26
export async function getTutoringReport(req, res) {
  res.json({ data: await reportService.getTutoringReport(req.valid.query) });
}

export async function getMyTutoringContributions(req, res) {
  res.json({ data: await reportService.getMyTutoringContributions(req.user._id) });
}
