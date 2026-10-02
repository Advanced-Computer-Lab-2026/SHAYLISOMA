import { AdvisorEmail } from '../../models/AdvisorEmail.js';
import { advisorMembershipEmail } from '../../emails/advisorMembershipEmail.js';

// REQ-13: demo email history ends in the seeded membership state; no account edits or SMTP.
export const advisorEmailsSeeder = {
  name: 'Advisor emails',
  async run({ users }) {
    const docs = users.advisors.flatMap((advisor) => {
      const outcomes = advisor.advisorProfile.isInAdvisingSystem
        ? [true, false, true]
        : [true, false];
      return outcomes.map((isInAdvisingSystem, index) => {
        const email = advisorMembershipEmail({ fullName: advisor.fullName, isInAdvisingSystem });
        return {
          advisor: advisor._id,
          recipientEmail: advisor.email,
          subject: email.subject,
          text: `[Demo email]\n\n${email.text}`,
          createdAt: new Date(Date.now() - (outcomes.length - index) * 86400000),
        };
      });
    });
    await AdvisorEmail.create(docs);
    return `${docs.length} demo emails for Advisors`;
  },
};
