import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import ListSubheader from '@mui/material/ListSubheader';
import Menu from '@mui/material/Menu';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Typography from '@mui/material/Typography';
import { motion } from 'motion/react';
import { useState } from 'react';
import { wordIn } from '../../../motion';
import { liquid } from '../../../theme/tokens';

// Seeded accounts (server/src/seed/data/users.js and demoScenarios.js). Shown in development
// builds ONLY. Each role has one account per situation worth testing, so every feature has a
// login that lands right on it. `note` says what that account is in the middle of.
const student = (name) => `${name}.demo@student.guc.edu.eg`;
// REQ-103–115: shared graduation seed fixtures.
const GRADUATION_TEST_ACCOUNTS = import.meta.env.DEV
  ? [
      ['Omar Hassan [Create Plan]', 'REQ-103'],
      ['Mariam Adel [Edit Draft]', 'REQ-104'],
      ['Youssef Ahmed [Delete Draft]', 'REQ-105'],
      ['Salma Mostafa [Incomplete Draft]', 'REQ-106'],
      ['Ahmed Tarek [Ready to Submit]', 'REQ-107'],
      ['Nour Khaled [Exit Exam Eligible]', 'REQ-108–109'],
      ['Farah Nabil [Coordinator Review]', 'REQ-110–113'],
      ['Hana Mohamed [Accepted Plan]', 'REQ-114'],
      ['Karim Ali [Exit Exam Decision]', 'REQ-115'],
    ].map(([name, requirement], index) => ({
      name,
      note: `99-${9201 + index} · ${requirement}`,
      email: `p5.fixture.${9201 + index}@student.guc.edu.eg`,
    }))
  : [];

// REQ-83–88, REQ-95–96: disposable demo logins for the Person 6 fixtures.
const EXTRA_HOURS_TEST_ACCOUNTS = import.meta.env.DEV
  ? [
      [
        '55-2091',
        'Mariam Ahmed',
        'mariam.ahmed',
        'REQ-83–87',
        'Pending request with repeated and new courses',
      ],
      [
        '55-2092',
        'Salma Hassan',
        'salma.hassan',
        'REQ-84–87',
        'Pending request for Coordinator review and filters',
      ],
      ['55-2093', 'Menna Mohamed', 'menna.mohamed', 'REQ-83', 'Draft graduation plan'],
      ['55-2094', 'Nour Khaled', 'nour.khaled', 'REQ-83', 'Submitted graduation plan'],
      ['55-2095', 'Omar Mahmoud', 'omar.mahmoud', 'REQ-83', 'Accepted graduation plan'],
      [
        '55-2096',
        'Hager Ibrahim',
        'hager.ibrahim',
        'REQ-88, 95',
        'Failed, cancelled, refunded and rejected history',
      ],
      [
        '55-2097',
        'Yara Adel',
        'yara.adel',
        'REQ-95–96',
        'Pending requests from two advisors for withdrawal checks',
      ],
      ['55-2098', 'Nada Ibrahim', 'nada.ibrahim', 'REQ-95–96', 'Withdrawn request in history'],
      [
        '55-2101',
        'Amira Nabil',
        'amira.nabil',
        'REQ-88, 95–96',
        'Approved and awaiting payment choice',
      ],
      [
        '55-2102',
        'Youssef Khaled',
        'youssef.khaled',
        'REQ-95–96',
        'Rejected request cannot be withdrawn',
      ],
      ['55-2103', 'Karim Adel', 'karim.adel', 'REQ-88, 95–96', 'Paid request cannot be withdrawn'],
      [
        '55-2104',
        'Nourhan Fathy',
        'nourhan.fathy',
        'REQ-88, 95–96',
        'Deferred request cannot be withdrawn',
      ],
      [
        '55-2105',
        'Nabila Ahmed',
        'req83.probation',
        'REQ-83',
        'Probation blocks extra-hours requests',
      ],
    ].map(([id, name, address, requirement, description]) => ({
      name: `${name} (${description})`,
      email: student(address),
      note: [id, requirement, description].join(' · '),
    }))
  : [];

// REQ-90–94, REQ-97–102, REQ-127: permanent demo fixtures from person10FinancialScenarios.js.
const FINANCIAL_TEST_ACCOUNTS = import.meta.env.DEV
  ? [
      [94001, 'Ahmed Tarek [Payment Choice]', 'REQ-90'],
      [94002, 'Mariam Hassan [Exact Wallet Balance]', 'REQ-91'],
      [94003, 'Nour Mohamed [Insufficient Wallet Balance]', 'REQ-91'],
      [94004, 'Omar Samir [Stripe Test Payment]', 'REQ-91'],
      [94005, 'Jana Adel [Eligible Installment]', 'REQ-92'],
      [94006, 'Habiba Fathy [Missing Installment]', 'REQ-92'],
      [94007, 'Seif Nabil [Cancel and Retry]', 'REQ-93'],
      [94008, 'Malak Sherif [Decline and Retry]', 'REQ-93'],
      [94009, 'Nour Abdelaziz [Wallet Receipt]', 'REQ-94'],
      [94010, 'Yasmin Mostafa [Deferred Confirmation]', 'REQ-94'],
      [94011, 'Farida Hossam [Financial History and Export]', 'REQ-94, 97–101, 127'],
      [94012, 'Layla Mahmoud [Empty History]', 'REQ-97'],
      [94013, 'Karim Anwar [Ready for Refund]', 'REQ-102'],
      [94014, 'Hana Nasser [Ready for Cancellation]', 'REQ-102'],
      [94015, 'Amina Fouad [Already Refunded]', 'REQ-97, 102'],
      [94016, 'Youssef Galal [Manual Review Required]', 'REQ-102'],
      [94017, 'Dina Khaled [Failed Payment, No Receipt]', 'REQ-94'],
    ].map(([id, name, requirement]) => ({
      name,
      note: `99-${id} · ${requirement}`,
      email: `p10.fixture.${id}@student.guc.edu.eg`,
    }))
  : [];

const EVALUATION_ACCOUNTS = import.meta.env.DEV
  ? [
      ['99-95001', 'incomplete', 'Salma Ahmed', 'Incomplete Schedule'],
      ['99-95002', 'complete', 'Mariam Khaled', 'Complete Schedule, Timetable Clash'],
      ['99-95003', 'full', 'Evaluation Full Slot Occupant', 'Full Tutorial'],
      ['99-95004', 'removal-pending', 'Nour Hassan', 'Mandatory Removal Pending'],
      ['99-95005', 'removal-approved', 'Hana Mahmoud', 'Mandatory Removal Approved'],
      ['99-95006', 'removal-rejected', 'Yara Mostafa', 'Mandatory Removal Rejected'],
      ['99-95007', 'slot-approved', 'Farah Adel', 'Approved Slot Change'],
      ['99-95008', 'slot-rejected', 'Evaluation Slot Change Rejected', 'Rejected Slot Change'],
      ['99-95010', 'reversal-pending', 'Omar Khaled', 'Wallet Reversal Pending'],
      ['99-95011', 'reversal-completed', 'Mariam Nader', 'Wallet Reversal Completed'],
      ['99-95012', 'reversal-declined', 'Ahmed Samir', 'Wallet Reversal Declined'],
    ].map(([id, key, name, condition]) => ({
      name: `${name} (${condition})`,
      email: student('sprint2.' + key),
      note: id,
    }))
  : [];

const DELEGATOR_ACCOUNTS = [
  { name: 'Mariam Khaled [Overloaded source]', email: 'delegator.eval.source@guc.edu.eg' },
  { name: 'Ahmed Nabil [Receiving advisor]', email: 'delegator.eval.receiver@guc.edu.eg' },
  { name: 'Nour Adel [Slot-change specialist]', email: 'delegator.eval.specialist@guc.edu.eg' },
  { name: 'Farah Samir [On leave]', email: 'delegator.eval.leave@guc.edu.eg' },
  {
    name: 'Mostafa Ibrahim [Outside advising system]',
    email: 'delegator.eval.ineligible@guc.edu.eg',
  },
];

const ROLES = [
  {
    label: 'Normal Student',
    evaluationTests: [
      {
        name: 'Evaluation Nonmatching Swap Student',
        note: '99-95009 · DMET cohort',
        email: student('sprint2.nonmatch'),
      },
    ],
    accounts: [
      {
        name: 'Ali Hamdy (Assigned Schedule)',
        note: 'Classmates want his group: can swap schedules',
        email: student('normal.student'),
      },
      {
        name: 'Rana Hassan (Open Swap)',
        note: 'Has an open swap request (can withdraw it)',
        email: student('schedule.student1'),
      },
      {
        name: 'Yara Khaled (Matching Swap)',
        note: 'Can complete Rana’s open request',
        email: student('schedule.student9'),
      },
      {
        name: 'Nada Adel (Completed Swap)',
        note: 'Completed a swap: now in the other tutorial',
        email: student('schedule.student4'),
      },
      {
        name: 'Mostafa Kamal (Withdrawn Swap)',
        note: 'Withdrew a swap request',
        email: student('schedule.student2'),
      },
      { name: 'Laila Mostafa (No Schedule)', note: '58-1006', email: student('laila.mostafa') },
      {
        name: 'Nourhan Khaled (Non-matching Swap)',
        note: '58-1002 · Different course set',
        email: student('nourhan.khaled'),
      },
    ],
  },
  {
    label: 'Advising Student',
    graduationTests: GRADUATION_TEST_ACCOUNTS,
    extraHoursTests: EXTRA_HOURS_TEST_ACCOUNTS,
    financialTests: FINANCIAL_TEST_ACCOUNTS,
    evaluationTests: EVALUATION_ACCOUNTS,
    accounts: [
      {
        name: 'Farida Samir (Review Ready, Withdrawn Slot Change)',
        note: 'On probation · schedule ready for her review',
        email: student('advising.student'),
      },
      // Permanent test students (docs/testing/LENA-ADAM-TEST-STUDENTS.md). The owner's database
      // keeps Lena's real address; LENA_LOGIN_EMAIL in server/.env (never committed) points the
      // tile at it. Everyone else gets the synthetic fixture address.
      {
        name: 'Lena El Otefy (Probation, Email Testing, Graduation Planning, Exit Exam)',
        note: 'Probation · semester 10 · graduation plan and exit exam',
        email: import.meta.env.VITE_LENA_LOGIN_EMAIL || 'lena.fixture.98119@student.guc.edu.eg',
      },
      {
        name: 'Adam Elebiary (Good Standing, Mandatory Courses, Negative Graduation Eligibility)',
        note: 'Good standing · extra hours, wallet and installments',
        email: 'adam.elebiary@student.guc.edu.eg',
      },
      {
        name: 'Lavie Mohamed (30 Mandatory Credits)',
        note: 'REQ-63: mandatory courses use all 30 allowed hours',
        email: student('lavie.mohamed'),
      },
      {
        name: 'Yassin Nassar (Probation Threshold)',
        note: 'REQ-59: GPA 3.70, semester 5, 23 allowed hours',
        email: student('yassin.nassar'),
      },
      {
        name: 'Ibrahim Ramy (Bachelor Project, Humanities Limit)',
        note: 'REQ-60: bachelor project humanities limit',
        email: student('ibrahim.ramy'),
      },
      {
        name: 'Hadeer Sameh (Existing Draft)',
        note: 'Advisor is still drafting',
        email: student('hadeer.sameh'),
      },
      {
        name: 'Reem Sami (Review Ready, Pending Slot Change, Extra Hours)',
        note: 'Asked for a class change · extra hours waiting for approval',
        email: student('reem.sami'),
      },
      {
        name: 'Mariam Tarek (Wallet Paid, Reopened Schedule)',
        note: 'Paid extra hours from the wallet',
        email: student('mariam.tarek'),
      },
      {
        name: 'Dina Ashraf (Deferred Extra Hours)',
        note: 'Extra hours deferred to the next installment',
        email: student('dina.ashraf'),
      },
      {
        name: 'Amr Wael (Probation, Extra Hours Blocked)',
        note: 'On probation: fewer hours, cannot get extra hours',
        email: student('amr.wael'),
      },
      {
        name: 'Seif Nader (Processed Schedule)',
        note: 'Schedule processed',
        email: student('seif.nader'),
      },
    ],
  },
  {
    label: 'Advisor',
    delegatorTests: DELEGATOR_ACCOUNTS,
    accounts: [
      {
        name: 'Mona Hassan',
        note: 'Most students: schedules to build, requests to decide',
        email: 'advisor1.demo@guc.edu.eg',
      },
      { name: 'Omar Fathy', note: 'A draft in progress', email: 'advisor2.demo@guc.edu.eg' },
      {
        name: 'Evaluation Demo Advisor',
        note: 'Active in advising with no assigned students',
        email: 'advisor.evaluation.demo@guc.edu.eg',
      },
      { name: 'Salma Adel', note: 'Mostly finished students', email: 'advisor3.demo@guc.edu.eg' },
      {
        name: 'Youssef Ibrahim',
        note: 'Not in the advising system',
        email: 'advisor4.demo@guc.edu.eg',
      },
    ],
  },
  {
    label: 'Coordinator',
    accounts: [{ name: 'Karim Mansour', email: 'coordinator.demo@guc.edu.eg' }],
  },
  {
    label: 'Administrator',
    accounts: [{ name: 'Nadia El-Sayed', email: 'admin.demo@guc.edu.eg' }],
  },
  {
    label: 'Deactivated',
    accounts: [{ name: 'Tarek Nabil (Deactivated)', email: student('inactive.student') }],
  },
];

const accountCount = (role) =>
  role.accounts.length +
  (role.graduationTests?.length ?? 0) +
  (role.extraHoursTests?.length ?? 0) +
  (role.financialTests?.length ?? 0) +
  (role.evaluationTests?.length ?? 0) +
  (role.delegatorTests?.length ?? 0);

const evaluationGroups = [
  ['Graduation Workload Relief', [['Reem Magdy', 'grad', 'Five private graduation drafts']]],
  ['Slot-Change Optimization', [['Hassan Yasser', 'slot', 'Five pending slot changes']]],
  ['Receiving Advisors', [
    ['Laila Maher', 'specialist', 'Graduation planning specialist'],
    ['Karim Adel', 'limited', 'Graduation planning with limited availability'],
  ]],
  ['Leave and Availability', [['Dina Mostafa', 'leave', 'On leave with a pending slot change']]],
  ['Authorization Restrictions', [['Sherif Mahmoud', 'excluded', 'Outside the advising system']]],
];

const evaluationStudents = [
  ['Aya Mahmoud', 'Long waiting time'],
  ['Ziad Hossam', 'Academic probation'],
  ['Rana Tarek', 'Pending slot change'],
  ['Mahmoud Nader', 'Pending slot change'],
  ['Lina Wael', 'Pending slot change'],
  ['Hana Ehab', 'Slot change requiring leave coverage'],
  ['Salma Fawzy', 'Saved draft needs one course assignment'],
  ['Yassin Samir', 'Saved graduation draft'],
  ['Menna Hatem', 'Saved graduation draft'],
  ['Adham Ashraf', 'Saved graduation draft'],
  ['Nadine Osama', 'Saved draft needs one course assignment'],
];

function evaluationAccounts(role, run) {
  if (!import.meta.env.DEV || !/^(?!00)\d{2}$/.test(run)) return [];
  const prefix = 'delegator.eval.r' + run + '.';
  if (role === 'Advisor') {
    return evaluationGroups.flatMap(([heading, accounts]) => [
      { heading },
      ...accounts.map(([name, key, note]) => ({
        name,
        note,
        email: prefix + key + '@guc.edu.eg',
      })),
    ]);
  }
  if (role === 'Advising Student') {
    return [
      { heading: 'Evaluation Students' },
      ...evaluationStudents.map(([name, note], index) => ({
        name, note,
        email: prefix + 'student' + String(index + 1).padStart(2, '0') + '@student.guc.edu.eg',
      })),
    ];
  }
  return [];
}

const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD ?? '';

const chipsIn = {
  ...wordIn,
  visible: { ...wordIn.visible, transition: { ...wordIn.visible.transition, delay: 0.8 } },
};

/**
 * Flat glass tiles at the foot of the login card, one per role. A role with one account fills
 * its email in one click; a role with several opens the list of situations first.
 */
export default function DemoAccounts({ onPick }) {
  const [menu, setMenu] = useState(null); // { anchor, role }
  const [run, setRun] = useState('01');
  const showRuns = import.meta.env.DEV && ['Advisor', 'Advising Student'].includes(menu?.role.label);
  const pick = (account) => {
    setMenu(null);
    onPick(account.email, DEMO_PASSWORD);
  };
  return (
    <Box
      component={motion.div}
      variants={chipsIn}
      initial="hidden"
      animate="visible"
      sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}
    >
      {/* The label centred over the tiles (docs/approved-designs/Login) */}
      <Typography sx={{ fontSize: 13, color: 'text.secondary', textAlign: 'center' }}>
        Demo accounts
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 0.75 }}>
        {ROLES.map((role) => (
          <ButtonBase
            key={role.label}
            aria-haspopup={accountCount(role) > 1 ? 'menu' : undefined}
            onClick={(event) =>
              accountCount(role) > 1
                ? setMenu({ anchor: event.currentTarget, role })
                : pick(role.accounts[0])
            }
            title={
              accountCount(role) > 1
                ? `${accountCount(role)} accounts to choose from`
                : role.accounts[0].email
            }
            sx={{
              // A flat glass tile: whiter than the card, hairline edge; hover whitens it and
              // tints the edge red (no lift, no shadow)
              ...liquid.tile,
              height: 32,
              px: 1,
              borderRadius: '10px',
              fontSize: 12,
              fontWeight: 500,
              color: 'text.primary',
              background: 'rgba(255,255,255,.8)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              transition: 'background-color 200ms, border-color 200ms, transform 200ms',
              '&:hover': { background: '#FFFFFF', borderColor: 'rgba(10,132,255,.28)' },
              '&:active': { transform: 'scale(.98)' },
              '&:focus-visible': {
                outline: '2px solid',
                outlineColor: 'accent.500',
                outlineOffset: 2,
              },
            }}
          >
            {role.label}
            {accountCount(role) > 1 && (
              <Box component="span" sx={{ ml: 0.5, color: 'text.secondary' }}>
                · {accountCount(role)}
              </Box>
            )}
          </ButtonBase>
        ))}
      </Box>
      <Menu
        open={Boolean(menu)}
        anchorEl={menu?.anchor}
        onClose={() => setMenu(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        slotProps={{
          paper: { sx: { width: 340, maxHeight: 380 } },
        }}
      >
        {[
          ...(menu?.role.accounts ?? []),
          ...(showRuns ? [{ runInput: true }, ...evaluationAccounts(menu.role.label, run)] : []),
          ...(menu?.role.delegatorTests
            ? [{ heading: 'Earlier Delegator Fixtures' }, ...menu.role.delegatorTests]
            : []),
          ...(menu?.role.graduationTests
            ? [{ heading: 'Person 5 - Graduation Plan Tests' }, ...menu.role.graduationTests]
            : []),
          ...(menu?.role.extraHoursTests?.length
            ? [{ heading: 'Person 6 - Extra Hours Tests' }, ...menu.role.extraHoursTests]
            : []),
          ...(menu?.role.financialTests?.length
            ? [{ heading: 'Person 10 - Extra-Hours Financial Tests' }, ...menu.role.financialTests]
            : []),
          ...(menu?.role.evaluationTests?.length
            ? [{ heading: 'Sprint 2 Evaluation' }, ...menu.role.evaluationTests]
            : []),
        ].map((account) =>
          account.runInput ? (
            <ListSubheader key="delegator-run" disableSticky sx={{ py: 1 }}>
              <TextField
                label="Advisa Delegator Testing run"
                value={run}
                onChange={(event) => setRun(event.target.value.replace(/\D/g, '').slice(0, 2))}
                onKeyDown={(event) => {
                  if (event.key !== 'Escape' && event.key !== 'Tab') event.stopPropagation();
                }}
                size="small"
                fullWidth
                error={!/^(?!00)\d{2}$/.test(run)}
              />
            </ListSubheader>
          ) : account.heading ? (
            <ListSubheader key={account.heading} disableSticky sx={{ color: 'text.secondary' }}>
              {account.heading}
            </ListSubheader>
          ) : (
            <MenuItem
              key={account.email}
              onClick={() => pick(account)}
              sx={{ display: 'block', py: 0.875, whiteSpace: 'normal' }}
            >
              <Typography sx={{ fontSize: 13.5, fontWeight: 600 }}>{account.name}</Typography>
              {account.note && (
                <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                  {account.note}
                </Typography>
              )}
            </MenuItem>
          ),
        )}
      </Menu>
    </Box>
  );
}
