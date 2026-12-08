import { ScheduleTemplate } from '../models/ScheduleTemplate.js';
import { AppError } from '../utils/AppError.js';
import {
  calculateComponentMetrics,
  getDemandComponent,
  loadDemandContext,
  summarizeDemand,
} from './demandAnalytics.service.js';
import {
  getDemandForecast,
  loadTeachingPreferences,
  requireAnalyticsTerm,
} from './demandPlanning.service.js';
import { DAYS } from '../constants/enums.js';
import { DAY_SLOTS } from '../constants/rules.js';

const assigned = (group) => group.assignedCount ?? 0;
const byNumber = (a, b) => a.groupNumber - b.groupNumber;
const timetable = (group) =>
  (group.meetings ?? [])
    .map(({ day, startTime, endTime }) => `${day}:${startTime}:${endTime}`)
    .sort()
    .join('|');
const sameId = (a, b) => String(a) === String(b);

async function getTemplateSlots(term, groups) {
  const templates = await ScheduleTemplate.find({
    term,
    slots: { $in: groups.map(({ _id }) => _id) },
  })
    .select('slots')
    .lean();
  return new Set(templates.flatMap(({ slots }) => slots.map(String)));
}

export function canConsolidate(groups, source, target, unmet, templateSlots) {
  if (
    !source ||
    !target ||
    sameId(source._id, target._id) ||
    unmet === null ||
    templateSlots.has(String(source._id))
  )
    return false;
  if (assigned(source) && (!timetable(source) || timetable(source) !== timetable(target)))
    return false;
  if (assigned(source) + assigned(target) > target.capacity) return false;
  const current = calculateComponentMetrics(groups, unmet);
  return (
    current.available - Math.max(0, source.capacity - assigned(source)) - assigned(source) >= unmet
  );
}

export function recommendationsForComponent(row, groups, templateSlots) {
  const { metrics } = row;
  if (metrics.shortage > 0 && metrics.unmet > 0) {
    return [
      {
        priority: 'High',
        kind: 'expand',
        title: 'Add seats for verified demand',
        additionalSeats: metrics.shortage,
        evidence: `${metrics.assigned} reserved + ${metrics.unmet} verified unmet · ${metrics.capacity} planned seats`,
        action: groups.length
          ? 'Compare increasing group capacity with opening an additional group. Confirm room and instructor availability.'
          : 'Plan an additional group. Confirm room and instructor availability.',
      },
    ];
  }
  if (metrics.unmet > 0 && metrics.pressure >= 90) {
    return [
      {
        priority: 'Medium',
        kind: 'pressure',
        title: 'Review high demand pressure',
        evidence: `${metrics.unmet} verified unmet · ${metrics.available} available seats`,
        action: 'Check whether existing seats can serve the students before increasing capacity.',
      },
    ];
  }
  const low = groups
    .filter((group) => group.capacity > 0 && assigned(group) / group.capacity < 0.5)
    .sort((a, b) => assigned(a) - assigned(b) || byNumber(a, b));
  if (!low.length) return [];
  for (const source of low) {
    const target = groups.find((group) =>
      canConsolidate(groups, source, group, metrics.unmet, templateSlots),
    );
    if (target) {
      return [
        {
          priority: 'Medium',
          kind: 'consolidate',
          title: 'Review potential consolidation',
          source: String(source._id),
          target: String(target._id),
          evidence: `Group ${source.groupNumber}: ${assigned(source)}/${source.capacity} · Group ${target.groupNumber}: ${assigned(target)}/${target.capacity} · ${metrics.unmet} verified unmet`,
          action:
            'Preview the merge and confirm room, staffing, and dependent schedules before planning any change.',
        },
      ];
    }
  }
  return [
    {
      priority: 'Low',
      kind: 'review',
      title: 'Review underutilized groups',
      evidence: `${low.length} of ${groups.length} groups below 50% reserved occupancy`,
      action:
        'Review timetable and resource allocation. Low occupancy alone does not establish room to consolidate.',
    },
  ];
}

export function simulateCapacityChange(groups, unmet, scenario, templateSlots = new Set()) {
  const { operation, group, target, capacity } = scenario;
  const existing = groups.find(({ _id }) => sameId(_id, group));
  const receiving = groups.find(({ _id }) => sameId(_id, target));
  let projected;
  if (operation === 'add') {
    projected = [...groups, { capacity, assignedCount: 0 }];
  } else if (!existing) {
    throw new AppError(400, 'Choose a group in this component');
  } else if (operation === 'consolidate') {
    if (!canConsolidate(groups, existing, receiving, unmet, templateSlots)) {
      throw new AppError(
        409,
        'These groups cannot be combined with the recorded demand, reservations, timetable, and template constraints',
      );
    }
    projected = groups
      .filter((entry) => entry !== existing)
      .map((entry) =>
        entry === receiving
          ? { ...entry, assignedCount: assigned(entry) + assigned(existing) }
          : entry,
      );
  } else {
    if (capacity < assigned(existing))
      throw new AppError(409, 'Capacity cannot be lower than existing reservations');
    if (
      (operation === 'increase' && capacity <= existing.capacity) ||
      (operation === 'reduce' && capacity >= existing.capacity)
    ) {
      throw new AppError(400, 'Enter a capacity in the direction of the selected change');
    }
    projected = groups.map((entry) => (entry === existing ? { ...entry, capacity } : entry));
  }
  return {
    current: calculateComponentMetrics(groups, unmet),
    projected: calculateComponentMetrics(projected, unmet),
  };
}

export async function previewDemandCapacity(params, filters, scenario) {
  const { groups, metrics, term } = await getDemandComponent(params, filters);
  const linked =
    scenario.operation === 'consolidate' ? await getTemplateSlots(term._id, groups) : new Set();
  return simulateCapacityChange(groups, metrics.unmet, scenario, linked);
}

async function loadReportRows(filters) {
  const term = await requireAnalyticsTerm(filters.term);
  const { offerings, slots, demand } = await loadDemandContext(term, filters);
  const { rows } = summarizeDemand(offerings, slots, demand, {
    component: filters.component,
    hasCoverage: term.isCurrent,
  });
  const groupsByComponent = Map.groupBy(slots, ({ offering, type }) => `${offering}:${type}`);
  const templateSlots = await getTemplateSlots(term._id, slots);
  return rows.flatMap((row) =>
    Object.entries(row.components).map(([component, metrics]) => {
      const entry = { offering: row._id, course: row.course, component, metrics };
      const groups = (groupsByComponent.get(`${row._id}:${component}`) ?? []).sort(byNumber);
      return {
        ...entry,
        recommendations: recommendationsForComponent(entry, groups, templateSlots),
      };
    }),
  );
}

const priority = { High: 0, Medium: 1, Low: 2 };

export function filterReport(rows, { search, sort = 'course', direction = 'asc' }) {
  const query = search?.toLowerCase();
  const value = (row) =>
    sort === 'course' ? row.course.code : sort === 'component' ? row.component : row.metrics[sort];
  return rows
    .filter(({ course }) => !query || `${course.code} ${course.name}`.toLowerCase().includes(query))
    .sort((a, b) => {
      const left = value(a);
      const right = value(b);
      if (left === null || right === null) return Number(left === null) - Number(right === null);
      const delta =
        typeof left === 'string'
          ? left.localeCompare(right, undefined, { numeric: true })
          : left - right;
      return (
        (direction === 'desc' ? -delta : delta) ||
        a.course.code.localeCompare(b.course.code) ||
        a.component.localeCompare(b.component)
      );
    });
}

export async function getDemandReport(filters) {
  const rows = filterReport(await loadReportRows(filters), filters);
  const { page = 1, limit = 15 } = filters;
  return {
    data: rows.slice((page - 1) * limit, page * limit),
    meta: { page, limit, total: rows.length },
  };
}

export async function getDemandRecommendations(filters) {
  const [rows, forecast, preferences] = await Promise.all([
    loadReportRows(filters),
    getDemandForecast({ ...filters, term: undefined }),
    loadTeachingPreferences(filters.term, filters),
  ]);
  const recommendations = rows.flatMap(({ offering, course, component, recommendations: items }) =>
    items.map((item) => ({ ...item, offering, course, component })),
  );
  const peaks = preferences.cells
    .flatMap((row, i) => row.map((count, j) => ({ count, i, j })))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count);
  if (peaks.length) {
    const { count, i, j } = peaks[0];
    const { startTime, endTime } = DAY_SLOTS[i];
    recommendations.push({
      priority: 'Low',
      kind: 'time',
      title: 'Review the most preferred time window',
      day: Object.values(DAYS)[j],
      startTime,
      endTime,
      evidence: `${count} students preferred this day and an overlapping time independently`,
      action:
        'Consider this window when planning new groups. These preferences apply across courses.',
    });
  }
  for (const row of forecast.rows.filter(
    ({ shortage, plannedCapacity }) => shortage > 0 || plannedCapacity === null,
  )) {
    recommendations.push({
      priority: row.shortage > 0 ? 'High' : 'Medium',
      kind: 'forecast',
      title: 'Prepare future capacity',
      term: row.term,
      course: row.course,
      component: row.component,
      evidence: `${row.projected} students in accepted plans · ${row.plannedCapacity ?? 'capacity not yet planned'}`,
      action: 'Review future offerings and confirm rooms and staffing before scheduling groups.',
      additionalSeats: row.shortage ?? undefined,
    });
  }
  return recommendations.sort(
    (a, b) =>
      priority[a.priority] - priority[b.priority] ||
      (b.additionalSeats ?? 0) - (a.additionalSeats ?? 0),
  );
}

const csvFields = [
  'capacity',
  'assigned',
  'available',
  'unmet',
  'occupancy',
  'pressure',
  'shortage',
];
function csvCell(value) {
  const raw = String(value ?? '');
  const safe = /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function demandCsv(rows) {
  const header = [
    'Course code',
    'Course name',
    'Component',
    'Capacity',
    'Reserved',
    'Available',
    'Verified unmet demand',
    'Occupancy (%)',
    'Demand pressure (%)',
    'Capacity shortage',
    'Recommended action',
  ];
  return (
    [
      header,
      ...rows.map(({ course, component, metrics, recommendations }) => [
        course.code,
        course.name,
        component,
        ...csvFields.map((key) => metrics[key]),
        recommendations.map(({ action }) => action).join(' '),
      ]),
    ]
      .map((row) => row.map(csvCell).join(','))
      .join('\r\n') + '\r\n'
  );
}

export async function exportDemandReport(filters) {
  return demandCsv(filterReport(await loadReportRows(filters), filters));
}
