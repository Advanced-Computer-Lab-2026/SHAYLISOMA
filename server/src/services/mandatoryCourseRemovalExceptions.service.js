import { REQUEST_STATUSES } from '../constants/enums.js';
import { MandatoryRemovalRequest } from '../models/MandatoryRemovalRequest.js';

/** Keep the transcript-derived rule intact; approved requests are a separate mandatory-list layer. */
export async function excludeApprovedMandatoryRemovalCandidates(studentId, candidates, session) {
  if (!candidates.length) return candidates;

  const candidateIds = candidates.map((result) => result.course?._id).filter(Boolean);
  if (!candidateIds.length) return candidates;

  let query = MandatoryRemovalRequest.find({
    student: studentId,
    status: REQUEST_STATUSES.APPROVED,
    course: { $in: candidateIds },
  }).select('course');
  if (session) query = query.session(session);

  const approvedIds = new Set((await query.lean()).map((request) => String(request.course)));
  return candidates.filter((result) => !approvedIds.has(String(result.course?._id)));
}
