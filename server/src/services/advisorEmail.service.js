import { AdvisorEmail } from '../models/AdvisorEmail.js';
import { AppError } from '../utils/AppError.js';
import { paginate } from '../utils/query.js';

// REQ-13: recipients come from the stored Advisor account, never from client input.
export async function storeAdvisorEmail(advisor, email) {
  return AdvisorEmail.create({
    advisor: advisor._id,
    recipientEmail: advisor.email,
    subject: email.subject,
    text: email.text,
  });
}

// REQ-13: membership removal does not revoke access to an active Advisor's inbox.
export async function listAdvisorEmails(advisorId, query) {
  return paginate(
    AdvisorEmail,
    { advisor: advisorId },
    {
      query,
      select: '_id recipientEmail subject createdAt',
    },
  );
}

export async function getAdvisorEmail(advisorId, emailId) {
  const email = await AdvisorEmail.findOne({ _id: emailId, advisor: advisorId }).select(
    '_id recipientEmail subject text createdAt',
  );
  if (!email) throw new AppError(404, 'Email not found in your inbox');
  return email;
}
