import * as transcriptService from '../services/transcript.service.js';
import { createTranscriptPdf } from '../services/transcript.pdf.service.js';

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

// REQ-56
export async function minePdf(req, res) {
  const data = await transcriptService.getMyTranscript(
    req.user,
    req.valid.query.academicYear,
  );

  const pdfBuffer = createTranscriptPdf(data);

  const studentId =
    data.student?.studentProfile?.studentId ??
    'student';

  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="transcript-${studentId}.pdf"`,
    'Content-Length': pdfBuffer.length,
  });

  res.send(pdfBuffer);
}

// REQ-56
export async function getPdf(req, res) {
  const data = await transcriptService.getTranscript(
    req.valid.params.id,
    req.user,
    req.valid.query.academicYear,
  );

  const studentId =
    data.student?.studentProfile?.studentId ??
    'student';

  const pdfBuffer = createTranscriptPdf(data);

  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="transcript-${studentId}.pdf"`,
    'Content-Length': pdfBuffer.length,
  });

  res.send(pdfBuffer);
}