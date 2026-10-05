import * as transcriptService from '../services/transcript.service.js';

// REQ-54 + REQ-55
export async function mine(req, res) {
  const data = await transcriptService.getMyTranscript(
    req.user,
    req.valid.query.academicYear,
  );

  res.json({ data });
}

// REQ-54 + REQ-55
export async function get(req, res) {
  const data = await transcriptService.getTranscript(
    req.valid.params.id,
    req.user,
    req.valid.query.academicYear,
  );

  res.json({ data });
}