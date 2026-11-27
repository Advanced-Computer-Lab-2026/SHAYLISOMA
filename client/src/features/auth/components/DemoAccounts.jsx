import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import ListSubheader from '@mui/material/ListSubheader';
import Menu from '@mui/material/Menu';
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
// REQ-103–115: development fixtures managed by graduationTestData.js.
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
      isGraduationFixture: true,
    }))
  : [];

// REQ-83–88, REQ-95–96: disposable demo logins for the Person 6 fixtures.
const EXTRA_HOURS_TEST_ACCOUNTS = import.meta.env.DEV
  ? [
      [
        'Mariam Ahmed [Pending Mixed-Course Request]',
        'mariam.ahmed',
        '55-2091 · REQ-84, REQ-85, REQ-86, REQ-87',
      ],
      ['Salma Hassan [Request Pending Rejection]', 'salma.hassan', '55-2092 · REQ-87'],
      [
        'Menna Mohamed [Graduation Confirmation After Acceptance]',
        'menna.mohamed',
        '55-2093 · REQ-83',
      ],
      ['Nour Khaled [Unconfirmed After Plan Rejection]', 'nour.khaled', '55-2094 · REQ-83'],
      ['Omar Mahmoud [Confirmed Graduation Status]', 'omar.mahmoud', '55-2095 · REQ-83'],
      [
        'Hager Ibrahim [Failed, Cancelled and Refunded History]',
        'hager.ibrahim',
        '55-2096 · REQ-85, REQ-86, REQ-95',
      ],
      ['Yara Adel [Withdrawal and Advisor Ownership]', 'yara.adel', '55-2097 · REQ-96'],
      [
        'Nada Ibrahim [Failed-Course Pricing and Withdrawn History]',
        'nada.ibrahim',
        '55-2098 · REQ-83, REQ-95, REQ-96',
      ],
      // These four fixtures have a dedicated password used only in development.
      [
        'Amira Nabil [Approved, Awaiting Payment Choice]',
        'amira.nabil',
        '55-2101 · REQ-88, REQ-95, REQ-96',
        'Guc96-H7m2V9q4',
      ],
      [
        'Youssef Khaled [Rejected Request Withdrawal Block]',
        'youssef.khaled',
        '55-2102 · REQ-88, REQ-96',
        'Guc96-H7m2V9q4',
      ],
      ['Karim Adel [Paid Request History]', 'karim.adel', '55-2103 · REQ-95', 'Guc96-H7m2V9q4'],
      [
        'Nourhan Fathy [Deferred Request History]',
        'nourhan.fathy',
        '55-2104 · REQ-95, REQ-96',
        'Guc96-H7m2V9q4',
      ],
    ].map(([name, address, note, password]) => ({ name, email: student(address), note, password }))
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

const ROLES = [
  {
    label: 'Normal Student',
    accounts: [
      {
        name: 'Ali Hamdy',
        note: 'Classmates want his group: can swap schedules',
        email: student('normal.student'),
      },
      {
        name: 'Rana Hassan',
        note: 'Has an open swap request (can withdraw it)',
        email: student('schedule.student1'),
      },
      {
        name: 'Yara Khaled',
        note: 'Can complete Rana’s open request',
        email: student('schedule.student9'),
      },
      {
        name: 'Nada Adel',
        note: 'Completed a swap: now in the other tutorial',
        email: student('schedule.student4'),
      },
      {
        name: 'Mostafa Kamal',
        note: 'Withdrew a swap request',
        email: student('schedule.student2'),
      },
      { name: 'Laila Mostafa', note: 'No schedule yet', email: student('laila.mostafa') },
    ],
  },
  {
    label: 'Advising Student',
    graduationTests: GRADUATION_TEST_ACCOUNTS,
    extraHoursTests: EXTRA_HOURS_TEST_ACCOUNTS,
    financialTests: FINANCIAL_TEST_ACCOUNTS,
    accounts: [
      {
        name: 'Farida Samir',
        note: 'On probation · schedule ready for her review',
        email: student('advising.student'),
      },
      {
        name: 'Adam Elebiary',
        note: 'Not started: no schedule built yet',
        email: 'adam.elebiary@student.guc.edu.eg',
      },
      { name: 'Hadeer Sameh', note: 'Advisor is still drafting', email: student('hadeer.sameh') },
      {
        name: 'Reem Sami',
        note: 'Asked for a class change · extra hours waiting for approval',
        email: student('reem.sami'),
      },
      {
        name: 'Mariam Tarek',
        note: 'Paid extra hours from the wallet · another waiting for a payment choice',
        email: student('mariam.tarek'),
      },
      {
        name: 'Dina Ashraf',
        note: 'Extra hours deferred to the next installment',
        email: student('dina.ashraf'),
      },
      {
        name: 'Amr Wael',
        note: 'On probation: fewer hours, cannot get extra hours',
        email: student('amr.wael'),
      },
      { name: 'Seif Nader', note: 'Schedule processed', email: student('seif.nader') },
    ],
  },
  {
    label: 'Advisor',
    accounts: [
      {
        name: 'Mona Hassan',
        note: 'Most students: schedules to build, requests to decide',
        email: 'advisor1.demo@guc.edu.eg',
      },
      { name: 'Omar Fathy', note: 'A draft in progress', email: 'advisor2.demo@guc.edu.eg' },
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
    accounts: [{ name: 'Tarek Nabil', email: student('inactive.student') }],
  },
];

// SEED_PASSWORD from server/.env, injected by vite.config.js on the dev server only
const accountCount = (role) =>
  role.accounts.length +
  (role.graduationTests?.length ?? 0) +
  (role.extraHoursTests?.length ?? 0) +
  (role.financialTests?.length ?? 0);

const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD ?? '';
// Vite exposes this value to the dev browser. Configure only a disposable fixture password.
const P5_DEMO_PASSWORD = import.meta.env.DEV ? (import.meta.env.VITE_P5_DEMO_PASSWORD ?? '') : '';

const chipsIn = {
  ...wordIn,
  visible: { ...wordIn.visible, transition: { ...wordIn.visible.transition, delay: 0.8 } },
};

/**
 * Flat glass tiles at the foot of the login card, one per role. A role with one account fills
 * its email + password in one click; a role with several opens the list of situations first.
 */
export default function DemoAccounts({ onPick }) {
  const [menu, setMenu] = useState(null); // { anchor, role }
  const pick = (account) => {
    setMenu(null);
    onPick(
      account.email,
      account.isGraduationFixture ? P5_DEMO_PASSWORD : (account.password ?? DEMO_PASSWORD),
    );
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
        Demo accounts{DEMO_PASSWORD ? ` · ${DEMO_PASSWORD}` : ' · SEED_PASSWORD'}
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
        slotProps={{ paper: { sx: { width: 340, maxHeight: 380 } } }}
      >
        {[
          ...(menu?.role.accounts ?? []),
          ...(menu?.role.graduationTests
            ? [{ heading: 'Person 5 - Graduation Plan Tests' }, ...menu.role.graduationTests]
            : []),
          ...(menu?.role.extraHoursTests?.length
            ? [{ heading: 'Person 6 - Extra Hours Tests' }, ...menu.role.extraHoursTests]
            : []),
          ...(menu?.role.financialTests?.length
            ? [{ heading: 'Person 10 - Extra-Hours Financial Tests' }, ...menu.role.financialTests]
            : []),
        ].map((account) =>
          account.heading ? (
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
