import { advisorMembershipEmail } from '../emails/advisorMembershipEmail.js';
import { explainEmailError, sendEmail } from '../utils/email.js';
import { addAdvisor, removeAdvisor } from './advisor.service.js';
import { storeAdvisorEmail } from './advisorEmail.service.js';

// Known mail errors get a clear, credential-free explanation; anything else just its code
const KNOWN_EMAIL_ERRORS = [
  'EAUTH',
  'EDNS',
  'ENOTFOUND',
  'ETIMEDOUT',
  'ECONNECTION',
  'ECONNREFUSED',
  'ESOCKET',
];
const safeEmailReason = (error) =>
  KNOWN_EMAIL_ERRORS.includes(error?.code)
    ? explainEmailError(error)
    : `error ${error?.code ?? 'unknown'}`;

// REQ-13: send only after a successful membership change. A failed email cannot undo
// the saved REQ-11/12 operation or safely be treated as a failed membership update.
async function notifyMembershipChange(advisor, send, store) {
  const action = advisor.advisorProfile.isInAdvisingSystem ? 'added to' : 'removed from';
  const savedMessage = `Advisor ${action} the advising system.`;
  const email = advisorMembershipEmail({
    fullName: advisor.fullName,
    isInAdvisingSystem: advisor.advisorProfile.isInAdvisingSystem,
  });
  let inboxMessage;
  let savedToInbox = false;
  try {
    await store(advisor, email);
    savedToInbox = true;
    inboxMessage = 'Email sent to the Advisor Inbox.';
  } catch {
    inboxMessage =
      'Email could not be saved to the Advisor Inbox. Contact the Coordinator to check inbox storage.';
  }
  // The real email goes to the Advisor's GUC address (or EMAIL_OVERRIDE_TO, e.g. the team Gmail)
  let deliveryMessage;
  try {
    const { delivered } = await send({ to: advisor.email, ...email });
    deliveryMessage = delivered
      ? 'Also sent by email.'
      : `Email sending is turned off on this server${savedToInbox ? ', so it was only saved to the Inbox' : ''}.`;
  } catch (error) {
    deliveryMessage = `It could not be sent by email right now${savedToInbox ? '; the Inbox copy is saved' : ''}.`;
    // Log a safe explanation only: raw transport errors may contain account credentials
    console.error(`Advisor membership email not sent: ${safeEmailReason(error)}`);
  }
  return { advisor, message: `${savedMessage} ${inboxMessage} ${deliveryMessage}` };
}

export async function addAdvisorWithEmail(id, send = sendEmail, store = storeAdvisorEmail) {
  const advisor = await addAdvisor(id);
  return notifyMembershipChange(advisor, send, store);
}

export async function removeAdvisorWithEmail(id, send = sendEmail, store = storeAdvisorEmail) {
  const advisor = await removeAdvisor(id);
  return notifyMembershipChange(advisor, send, store);
}
