// Owner: Person 2 (Req 5). Notifications for every seeded role so "view and mark as read" can be
// demoed from any account. Links only point at pages that exist in Sprint 1.
import { Notification } from '../../models/Notification.js';

const hoursAgo = (hours) => new Date(Date.now() - hours * 3600 * 1000);

// [title, message, type, link, hoursAgo, isRead]
const forAdvisingStudent = (advisorName) => [
  [
    'Advisor assigned',
    `${advisorName} is now your Advisor for Winter 2026/2027. You can see their contact details on your profile.`,
    'ADVISOR_ASSIGNED',
    '/profile',
    2,
    false,
  ],
  [
    'Refund credited to your wallet',
    'EGP 1,000 was refunded to your wallet for a cancelled extra hour.',
    'WALLET_REFUND',
    '/wallet',
    26,
    false,
  ],
  [
    'Payment received',
    'Your wallet payment of EGP 1,600 for 2 extra credit hours was successful.',
    'PAYMENT_SUCCEEDED',
    '/wallet',
    288,
    true,
  ],
  [
    'Welcome to Advisa',
    'Your advising account is ready. Check your profile to confirm your details.',
    'WELCOME',
    '/profile',
    600,
    true,
  ],
];

const forNormalStudent = () => [
  [
    'Schedule status updated',
    'Your schedule status changed. Open your profile to see the latest status.',
    'SCHEDULE_STATUS',
    '/profile',
    3,
    false,
  ],
  [
    'Swap window opens soon',
    'Group-based schedule swaps for Winter 2026/2027 open next week.',
    'SWAP_WINDOW',
    null,
    30,
    false,
  ],
  [
    'Welcome to Advisa',
    'Your student account is ready. Check your profile to confirm your details.',
    'WELCOME',
    '/profile',
    120,
    true,
  ],
];

const forStaff = (roleNote) => [
  ['Winter 2026/2027 is being set up', roleNote, 'TERM_SETUP', null, 5, false],
  [
    'Welcome to Advisa',
    'Your staff account is ready. Check your profile to confirm your details.',
    'WELCOME',
    '/profile',
    96,
    true,
  ],
];

const toDocs = (user, rows) =>
  rows.map(([title, message, type, link, hours, isRead]) => ({
    user: user._id,
    title,
    message,
    type,
    link,
    isRead,
    readAt: isRead ? hoursAgo(hours - 1) : null,
    createdAt: hoursAgo(hours),
  }));

export const notificationsSeeder = {
  name: 'Notifications',
  async run({ users }) {
    const [normalStudent, advisingStudent] = users.demoStudents;
    const advisor = users.advisors[0];

    const docs = [
      ...toDocs(normalStudent, forNormalStudent()),
      ...toDocs(advisingStudent, forAdvisingStudent(advisor.fullName)),
      ...toDocs(
        advisor,
        forStaff('Your advising student list will be ready before the advising deadline.'),
      ),
      ...toDocs(users.coordinator, forStaff('Review schedule groups before they are published.')),
      ...toDocs(users.admin, forStaff('Add the new academic term and course offerings.')),
    ];

    await Notification.create(docs);
    return `${docs.length} notifications for students and staff`;
  },
};
