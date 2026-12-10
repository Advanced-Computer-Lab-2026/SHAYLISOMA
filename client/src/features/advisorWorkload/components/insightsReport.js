import {
  csvCell,
  downloadFinancialRecords,
} from '../../financialRecords/exportFinancialRecords.js';

export const definitions = [
  [
    'Current snapshot',
    'Department-wide as of generation. Historical filters do not change this section. Eligible excludes inactive, non-member and on-leave advisors. Available requires positive effective capacity.',
  ],
  [
    'Overload',
    'Excess is summed per active advising member above effective capacity, including on-leave members who have work. Receiving capacity is positive unused capacity of eligible advisors.',
  ],
  [
    'Reporting dates',
    'Inclusive Cairo calendar dates. Today is counted through the generation timestamp. Advisor matches either end of a delegation, or the original advisor of a coverage request.',
  ],
  [
    'Approvals and outcomes',
    'Approvals are committed grants started in the period. Terminal events include grants approved before the period. Event totals count approvals and terminal transitions; academic edit events remain in Delegation History. Active at cutoff counts all grants still open at the reporting cutoff.',
  ],
  [
    'Status filter',
    'Filters delegation measures by status at cutoff. Coverage uses requests opened in the period, their full linked activity through the cutoff, and the advisor and case-type filters only.',
  ],
  [
    'Rates',
    "Each rate divides this period's approvals reaching the specified outcome by approvals with known cutoff status, including those still active. Withdrawals are excluded from successful completion.",
  ],
  [
    'Completion time',
    'Elapsed hours from approval to successful closure in the period. Average and median exclude missing timestamps. Slot-change decisions can complete coverage regardless of approval or rejection. Graduation submission completes advisor work.',
  ],
  [
    'Redistributed and completed points',
    'Totals use recorded per-case weights at approval. Missing values are counted separately. Unique cases use the stable case identifier and exclude records missing that identifier.',
  ],
  [
    'Coverage effectiveness',
    'Authorized, executed and completed are distinct. Requested-to-authorized and authorized-to-first-approval averages use records with both timestamps. A request is resolved only when its persisted history records resolution.',
  ],
  [
    'Recorded impact',
    'Before and after values come from the first and last linked approval snapshots. Multiple approvals may include intervening workload changes. Utilization uses the source capacity recorded at those approvals.',
  ],
  [
    'Historical limitations',
    'No historical department snapshots. Bulk is confirmed only for approvals sharing a transaction key across multiple grants. Single-case approval mode and historical leave attribution are unavailable.',
  ],
];

const table = (title, columns, rows) => [[title], columns, ...rows, []];
const value = (item) => (item === null || item === undefined ? 'Unavailable' : item);
const metrics = (record) =>
  Object.entries(record).flatMap(([label, item]) =>
    item && typeof item === 'object'
      ? Object.entries(item).map(([field, part]) => [label + ' / ' + field, value(part)])
      : [[label, value(item)]],
  );

export function insightsCsv(report) {
  const { period, workforce, activity, coverage, coverageSummary, comparisons, trends } = report;
  const rows = [
    ['Advisa Delegator Insights'],
    ['Generated (UTC)', report.generatedAt],
    ['Cairo date range', period.from, period.to],
    ['Actual cutoff (UTC)', period.end],
    ['Case type', report.filters.kind ?? 'All'],
    ['Cutoff status', report.filters.status ?? 'All'],
    [
      'Advisor filter',
      report.filters.advisorId ? (comparisons[0]?.name ?? 'Advisor unavailable') : 'All',
    ],
    [],
    ...table('Current snapshot', ['Metric', 'Value'], metrics(workforce)),
    ...table('Delegation activity', ['Metric', 'Value'], metrics(activity)),
    ...table('Coverage effectiveness', ['Metric', 'Value'], metrics(coverageSummary)),
    ...table(
      'Coverage requests',
      [
        'Advisor',
        'Requested',
        'Authorized',
        'Executed points',
        'Missing executed weights',
        'Completed points',
        'Missing completed weights',
        'Before',
        'After',
        'Remaining excess',
        'Status',
        'Coverage type',
      ],
      coverage.map((row) =>
        [
          row.advisor,
          row.requested,
          row.authorized,
          row.executed.points,
          row.executed.missingPoints,
          row.completed.points,
          row.completed.missingPoints,
          row.impact?.before,
          row.impact?.after,
          row.impact?.remaining,
          row.status,
          row.category ?? 'GRADUATION_DRAFT',
        ].map(value),
      ),
    ),
    ...table(
      'Advisor comparison',
      [
        'Advisor',
        'Assigned students',
        'Actionable cases',
        'Current points',
        'Capacity',
        'Utilization %',
        'Incoming',
        'Outgoing',
        'Completed',
        'Average completion hours',
      ],
      comparisons.map((row) =>
        [
          row.name,
          row.students,
          row.cases,
          row.workload,
          row.capacity,
          row.utilization,
          row.incoming,
          row.outgoing,
          row.completed,
          row.averageHours,
        ].map(value),
      ),
    ),
    ...table(
      'Recorded daily trends',
      [
        'Cairo day',
        'Approvals',
        'Completions',
        'Recorded transferred points',
        'Missing point weights',
      ],
      trends.map((row) => [row.day, row.approved, row.completed, row.points, row.missingPoints]),
    ),
    ...table('Definitions and limitations', ['Metric', 'Definition'], definitions),
  ];
  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
}

export const downloadInsights = (report) =>
  downloadFinancialRecords(insightsCsv(report), 'advisa-delegator-insights.csv');
