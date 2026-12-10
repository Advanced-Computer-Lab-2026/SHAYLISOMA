import { completionTime } from './insightsPresentation.js';
import { definitions } from './insightsReport.js';
import {
  breakEvenMonthlyCases,
  costRecoveryReason,
  estimateBusinessValue,
  parseAssumptions,
  projectBusinessValue,
} from './businessValue.js';
import { encodeWorkbook, percentCell } from './insightsWorkbook.js';

const readable = (value) =>
  value
    ? value
        .toLowerCase()
        .replaceAll('_', ' ')
        .replace(/^\w/, (letter) => letter.toUpperCase())
    : 'All';
const metrics = (data, labels) =>
  labels.map(([key, label, unit = 'Count']) => [
    label,
    unit === '%' ? percentCell(data[key]) : data[key],
    unit,
  ]);
const summary = (title, note, rows) => ({
  title,
  note,
  rows,
  headers: ['Measure', 'Value', 'Unit'],
  widths: [55, 38, 22],
});
const snapshot =
  'Current department snapshot at generation. Historical filters do not change these totals.';
const historical =
  'Historical reporting-period activity; inclusive Cairo dates through the recorded cutoff.';
const estimates =
  'Hypothetical assumptions and estimates. They do not represent measured financial savings, official pricing or GUC costs.';

const workforceMetrics = [
  ['eligible', 'Eligible Advisors'],
  ['available', 'Available Advisors'],
  ['onLeave', 'Advisors on Leave'],
  ['assignedStudents', 'Assigned Students'],
  ['actionableCases', 'Actionable Academic Cases'],
  ['workload', 'Weighted Workload', 'Points'],
  ['effectiveCapacity', 'Effective Capacity', 'Points'],
  ['receivingCapacity', 'Available Receiving Capacity', 'Points'],
  ['overloaded', 'Overloaded Advisors'],
  ['excess', 'Overload Above Effective Capacity', 'Points'],
  ['withoutEligibleOwner', 'Cases Without an Eligible Owner'],
  ['active', 'Active Delegations'],
  ['outstandingRequests', 'Outstanding Coverage Requests'],
];
const activityMetrics = [
  ['approved', 'Approved Delegations'],
  ['completed', 'Completed Delegations'],
  ['activeAtEnd', 'Active Delegations at Period Cutoff'],
  ['withdrawn', 'Withdrawn'],
  ['revoked', 'Revoked'],
  ['expired', 'Expired'],
  ['uniqueCases', 'Unique Cases Delegated'],
  ['missingCaseIds', 'Records Without a Stable Case Identifier'],
  ['events', 'Recorded Lifecycle Events'],
  ['bulk', 'Delegations Approved in a Batch'],
  ['approvalModeUnknown', 'Approval Mode Unavailable'],
  ['leaveCoverage', 'Historical Leave Coverage'],
  ['overrides', 'Manual Overrides'],
  ['overrideAuditMissing', 'Records Without Recommendation Audit Data'],
  ['knownOutcomes', 'Approvals with Known Outcome at Cutoff'],
  ['meanHours', 'Average Completion Time', 'Hours'],
  ['medianHours', 'Median Completion Time', 'Hours'],
  ['timedCompletions', 'Completions with Recorded Times'],
  ['completionRate', 'Completion Rate', '%'],
  ['expiryRate', 'Expiry Rate', '%'],
  ['revocationRate', 'Revocation Rate', '%'],
];
const coverageMetrics = [
  ['requests', 'Coverage Requests'],
  ['authorized', 'Requests with Author Permission'],
  ['executed', 'Requests with Delegations'],
  ['completed', 'Requests with Linked Completions'],
  ['resolved', 'Resolved Requests'],
  ['partiallyAuthorized', 'Requests Below Requested Points'],
  ['awaitingExecution', 'Authorized Requests Awaiting Execution'],
  ['unresolved', 'Unresolved Requests'],
  ['meanAuthorizationHours', 'Average Time to Author Permission', 'Hours'],
  ['meanExecutionHours', 'Average Time from Permission to Delegation', 'Hours'],
];
const weightRows = (label, weights = {}) => [
  [label + ' Workload', weights.points, 'Points'],
  [label + ' Records with Unavailable Workload Weights', weights.missingPoints, 'Records'],
];

function reportContext(report) {
  return [
    ['Reporting Start', report.period.from, 'Cairo date'],
    ['Reporting End', report.period.to, 'Cairo date'],
    ['Actual Reporting Cutoff', report.period.end, 'UTC'],
    ['Analytics Snapshot Generated', report.generatedAt, 'UTC'],
    ['Case Type Filter', readable(report.filters.kind)],
    ['Status at Cutoff Filter', readable(report.filters.status)],
    [
      'Advisor Filter',
      report.filters.advisorId
        ? (report.comparisons.find((row) => row.id === report.filters.advisorId)?.name ??
          'Unavailable')
        : 'All',
    ],
  ];
}

export function managementWorkbook(report) {
  const { workforce, activity, coverage, coverageSummary, comparisons, trends } = report;
  return encodeWorkbook([
    summary(
      'Executive Summary',
      'Advisa Delegator management performance report. See Metric Definitions for scope and limitations.',
      [
        ...reportContext(report),
        ...metrics(workforce, [
          ['eligible', 'Current Eligible Advisors'],
          ['overloaded', 'Current Overloaded Advisors'],
          ['receivingCapacity', 'Current Available Receiving Capacity', 'Points'],
        ]),
        ...metrics(activity, activityMetrics.slice(0, 2)),
        ...metrics(coverageSummary, coverageMetrics.slice(0, 5)),
        [
          'Data Quality',
          'Missing weights, uncertain outcomes and historical limitations are reported explicitly.',
        ],
      ],
    ),
    summary('Workforce Health', snapshot, metrics(workforce, workforceMetrics)),
    summary('Delegation Performance', historical, [
      ...metrics(activity, activityMetrics),
      ...weightRows('Redistributed', activity.redistributed),
      ...weightRows('Completed', activity.completedWork),
      ...Object.entries(activity.caseTypes ?? {}).map(([key, value]) => [
        'Approved / ' + readable(key),
        value,
        'Cases',
      ]),
      ...Object.entries(activity.outcomes ?? {}).map(([key, value]) => [
        'Cutoff outcome / ' + readable(key),
        value,
        'Grants',
      ]),
    ]),
    {
      title: 'Coverage Impact',
      note: 'Requests opened in the period. Linked activity through cutoff. The delegation status filter does not apply.',
      headers: [
        'Original Advisor',
        'Requested At (UTC)',
        'Request Status',
        'Requested (pts)',
        'Authorized (pts)',
        'Transferred (pts)',
        'Missing Transfer Weights',
        'Completed (pts)',
        'Missing Completion Weights',
        'Workload Before (pts)',
        'Workload After (pts)',
        'Overload Reduced (pts)',
        'Remaining Excess (pts)',
        'Workload Reduced (%)',
        'Hours to Permission',
        'Hours from Permission to Transfer',
        'Coverage Type',
      ],
      widths: [29, 28, 25, 16, 16, 16, 18, 16, 18, 17, 17, 17, 17, 17, 16, 23, 25],
      rows: coverage.map((row) => [
        row.advisor,
        row.requestedAt,
        row.status ? readable(row.status) : null,
        row.requested,
        row.authorized,
        row.executed.points,
        row.executed.missingPoints,
        row.completed.points,
        row.completed.missingPoints,
        row.impact?.before,
        row.impact?.after,
        row.impact?.overloadReduction,
        row.impact?.remaining,
        percentCell(row.impact?.percent),
        row.authorizationHours,
        row.executionHours,
        readable(row.category ?? 'GRADUATION_DRAFT'),
      ]),
    },
    {
      title: 'Advisor Comparison',
      note: 'Snapshot columns show current workload. Period columns show recorded historical activity for the selected filters.',
      headers: [
        'Advisor',
        'Current Assigned Students',
        'Current Actionable Cases',
        'Current Workload (pts)',
        'Current Capacity (pts)',
        'Current Utilization',
        'Period Incoming',
        'Period Outgoing',
        'Period Completed',
        'Average Completion (hours)',
      ],
      widths: [29, 19, 20, 20, 19, 18, 17, 17, 17, 23],
      rows: comparisons.map((row) => [
        row.name,
        row.students,
        row.cases,
        row.workload,
        row.capacity,
        percentCell(row.utilization),
        row.incoming,
        row.outgoing,
        row.completed,
        row.averageHours ?? completionTime(row.averageHours, row.completed).note,
      ]),
    },
    {
      title: 'Activity Trends',
      chart: true,
      note: 'Daily recorded activity in Cairo. Dates with no approvals or completions are omitted.',
      headers: [
        'Cairo Date',
        'Approved Delegations',
        'Completed Delegations',
        'Transferred Workload (pts)',
        'Records with Unavailable Workload Weights',
      ],
      widths: [18, 24, 25, 29, 42],
      rows: trends.map((row) => [
        row.day,
        row.approved,
        row.completed,
        row.points,
        row.missingPoints,
      ]),
    },
    {
      title: 'Metric Definitions',
      note: 'Definitions, data quality and limitations for interpreting this report.',
      headers: ['Measure', 'Definition'],
      widths: [32, 105],
      rows: definitions,
    },
  ]);
}

export function businessValueWorkbook(report, state) {
  const projected = state.mode === 'projected';
  const input = parseAssumptions(state[state.mode]);
  const result = projected
    ? projectBusinessValue(input)
    : estimateBusinessValue(input, report.activity.uniqueCases, report.period.elapsedDays);
  const breakEven = breakEvenMonthlyCases(input);
  return encodeWorkbook([
    summary('Business Value', estimates, [
      ['Calculator Mode', projected ? 'Projected University Usage' : 'Actual Usage'],
      ...(projected
        ? [['Projection Basis', '12 months at expected monthly activity']]
        : [
            ...reportContext(report),
            ['Recorded Unique Cases Used', report.activity.uniqueCases, 'Cases'],
            ['Elapsed Reporting Period', report.period.elapsedDays, 'Days'],
          ]),
      [
        'Calculation Status',
        result ? 'Estimated from the selected inputs' : 'Invalid or incomplete assumptions',
      ],
      [
        'Minimum Monthly Cases to Cover Annual Costs',
        breakEven.value ?? breakEven.note,
        'Cases per month',
      ],
      [
        'Break-even Definition',
        'Annual costs divided by the annual staff time value of one case per month, rounded up.',
      ],
      ...metrics(
        { ...result, paybackMonths: result?.paybackMonths ?? costRecoveryReason(result, input) },
        [
          ...(!projected
            ? [
                ['hours', 'Estimated Period Hours Saved', 'Hours'],
                ['value', 'Estimated Period Staff Time Value', 'EGP'],
              ]
            : []),
          ['monthlyHours', 'Estimated Monthly Hours Saved', 'Hours'],
          ['annualHours', 'Estimated Annual Hours Saved', 'Hours'],
          ['reduction', 'Estimated Coordination Time Reduction', '%'],
          ['annualValue', 'Estimated Annual Staff Time Value', 'EGP'],
          ['annualCost', 'Estimated Annual Costs', 'EGP'],
          ['net', 'Estimated Annual Net Benefit', 'EGP'],
          ['roi', 'Estimated Return on Investment', '%'],
          ['paybackMonths', 'Estimated Cost Recovery', 'Months'],
        ],
      ),
    ]),
    summary(
      'Assumptions',
      estimates,
      metrics(
        Object.fromEntries(
          Object.entries(input).map(([key, value]) => [key, Number.isFinite(value) ? value : null]),
        ),
        [
          ...(projected ? [['monthlyCases', 'Expected Monthly Cases', 'Cases']] : []),
          ['manual', 'Manual Coordination Time', 'Minutes per case'],
          ['assisted', 'Delegator-assisted Coordination Time', 'Minutes per case'],
          ['hourly', 'Staff Hourly Cost', 'EGP per hour'],
          ['license', 'Illustrative Annual License', 'EGP per year'],
          ['operating', 'Other Annual Costs', 'EGP per year'],
        ],
      ),
    ),
  ]);
}

export function downloadWorkbook(bytes, filename) {
  const url = URL.createObjectURL(
    new Blob([bytes], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
