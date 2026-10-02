import { advisorMembershipEmail } from '../emails/advisorMembershipEmail.js';
import { sendEmail } from '../utils/email.js';
import { addAdvisor, removeAdvisor } from './advisor.service.js';
import { storeAdvisorEmail } from './advisorEmail.service.js';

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
  try {
    await store(advisor, email);
    inboxMessage = 'Email sent to the Advisor Inbox.';
  } catch {
    inboxMessage =
      'Email could not be saved to the Advisor Inbox. Contact the Coordinator to check inbox storage.';
  }
  try {
    await send({
      to: advisor.email,
      ...email,
    });
  } catch {
    // Avoid logging SMTP errors: they may contain account or transport credentials.
  }
  return { advisor, message: `${savedMessage} ${inboxMessage}` };
}

export async function addAdvisorWithEmail(id, send = sendEmail, store = storeAdvisorEmail) {
  const advisor = await addAdvisor(id);
  return notifyMembershipChange(advisor, send, store);
}

export async function removeAdvisorWithEmail(id, send = sendEmail, store = storeAdvisorEmail) {
  const advisor = await removeAdvisor(id);
  return notifyMembershipChange(advisor, send, store);
}
