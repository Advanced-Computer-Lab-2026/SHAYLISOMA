import { AdvisorEmail } from '../../models/AdvisorEmail.js';
import { advisorMembershipEmail } from '../../emails/advisorMembershipEmail.js';
import { daysAgo, HISTORY } from './calendar.js';

// REQ-13: demo email history ends in the seeded membership state; no account edits or SMTP.
export const advisorEmailsSeeder = {
  name: 'Advisor emails',
  async run({ users }) {
    const docs = users.advisors.flatMap((advisor) => {
      // [added?, days ago]: the same moments as the notifications and advisor histories
      const outcomes = advisor.advisorProfile.isInAdvisingSystem
        ? [
            [true, HISTORY.advisorsFirstAdded],
            [false, HISTORY.advisorsLeft],
            [true, HISTORY.advisorsBack],
          ]
        : [
            [true, HISTORY.advisorsFirstAdded],
            [false, HISTORY.advisorsRemoved],
          ];
      return outcomes.map(([isInAdvisingSystem, days]) => {
        const email = advisorMembershipEmail({ fullName: advisor.fullName, isInAdvisingSystem });
        return {
          advisor: advisor._id,
          recipientEmail: advisor.email,
          subject: email.subject,
          text: `[Demo email]\n\n${email.text}`,
          createdAt: daysAgo(days, '10:00'),
        };
      });
    });
    await AdvisorEmail.create(docs);
    return `${docs.length} demo emails for Advisors`;
  },
};
