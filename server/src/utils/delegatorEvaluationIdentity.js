// Exact reserved addresses keep the evaluation safety boundary scoped to these fixtures.
const fixtureEmail =
  /^delegator\.eval\.(?:(?:source|receiver|specialist|leave|ineligible)@guc\.edu\.eg|student[1-4]@student\.guc\.edu\.eg)$/i;
const runEmail =
  /^delegator\.eval\.r(?!00)\d{2}\.(?:(?:grad|slot|leave|specialist|limited|excluded)@guc\.edu\.eg|student(?:0[1-9]|1[01])@student\.guc\.edu\.eg)$/i;

export const isDelegatorRunEmail = (email) => runEmail.test(email ?? '');
export const isDelegatorEvaluationEmail = (email) =>
  fixtureEmail.test(email ?? '') || isDelegatorRunEmail(email);

export const evaluationScope = (email) =>
  isDelegatorRunEmail(email) ? 'numbered' : fixtureEmail.test(email ?? '') ? 'legacy' : null;

export function canReceiveEvaluationCase(recipientScope, studentScope, kind) {
  if (!recipientScope) return true;
  if (kind === 'GRADUATION_DRAFT' || kind === 'SCHEDULE_PREPARATION')
    return recipientScope === 'numbered' && studentScope === 'numbered';
  return (
    kind === 'SLOT_CHANGE' &&
    (recipientScope === 'numbered' ? studentScope === 'numbered' : Boolean(studentScope))
  );
}

export const evaluationStudentEmailFilters = [runEmail, fixtureEmail];

export function evaluationDraftTarget(method, url) {
  const path = url.split('?')[0];
  if (method === 'GET')
    return /^\/api\/graduation-plans\/([a-f\d]{24})(?:\/delegated-options)?\/?$/i.exec(path)?.[1];
  if (method === 'PATCH') return /^\/api\/graduation-plans\/([a-f\d]{24})\/?$/i.exec(path)?.[1];
  if (method === 'POST')
    return /^\/api\/graduation-plans\/([a-f\d]{24})\/submit\/?$/i.exec(path)?.[1];
  return undefined;
}

export function evaluationRequestAllowed(method, url, email) {
  const path = url.split('?')[0];
  if (
    isDelegatorRunEmail(email) &&
    /^\/api\/advisor-workload\/schedule-coverage\/[a-f\d]{24}(?:\/.*)?$/i.test(path)
  )
    return true;
  if (method === 'GET') {
    return (
      /^\/api\/(?:auth\/me|home|notifications(?:\/unread-count)?|advisor-workload\/(?:me\/(?:delegations|configuration)|delegation-history|relief-requests(?:\/[a-f\d]{24})?))\/?$/.test(
        path,
      ) || /^\/api\/slot-change-requests\/staff\/[a-f\d]{24}(?:\/comparison)?\/?$/i.test(path)
    );
  }
  return (
    method === 'POST' &&
    (/^\/api\/slot-change-requests\/staff\/[a-f\d]{24}\/(?:approve|reject)\/?$/i.test(path) ||
      /^\/api\/notifications\/(?:read-all|[a-f\d]{24}\/read)\/?$/i.test(path))
  );
}
