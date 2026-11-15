import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { useMemo, useState } from 'react';
import { InkPanel, Panel, Progress } from '../../../components/layout/surfaces';
import { labelFor } from '../../../constants/labels';
import { AnimatedNumber } from '../../../motion';
import { displayFamily, monoFamily, palette, sessionTone } from '../../../theme/tokens';

// REQ-54 / REQ-55 / REQ-61: the student's curriculum as a degree map
// (docs/approved-designs/DegreeMap.dc.html). One column per recommended semester; every course is
// coloured passed / failed / in progress this term / remaining. Hovering, focusing or tapping a
// course rings what it needs first (its prerequisites) and outlines what it opens; the rest fades.
// Built only from the transcript API: completed, in-progress, remaining (curriculum minus passed
// and in progress) and the failed/unattended candidates, all over the whole history.

const STATE_LOOK = {
  passed: { bgcolor: palette.ink[900], color: '#FFFFFF' },
  failed: { bgcolor: palette.accent[600], color: '#FFFFFF' },
  current: { bgcolor: palette.ember[500], color: sessionTone('LAB').fg },
  remaining: { bgcolor: 'rgba(17,17,17,.06)', color: palette.ink[600], fontWeight: 500 },
};
const LEGEND = [
  ['passed', 'Passed'],
  ['failed', 'Failed'],
  ['current', 'This term'],
  ['remaining', 'Remaining'],
];

const codeOf = (row) => (row.course ?? row)?.code;
const creditsOf = (course) => Number(course?.creditHours) || 0;
const termText = (result) =>
  result?.period ? `${labelFor(result.period)} ${result.academicYear ?? ''}`.trim() : '';

/** Every course of the map, keyed by code, with its state and the result behind it */
function buildDegreeMap(data) {
  const nodes = new Map();
  const failedByCode = new Map(
    (data?.mandatoryCourseCandidates ?? []).map((result) => [codeOf(result), result]),
  );
  const put = (course, state, result) => {
    if (!course?.code) return;
    nodes.set(course.code, {
      code: course.code,
      name: course.name ?? course.code,
      credits: creditsOf(course),
      semester: Number(course.recommendedSemester) || null,
      prerequisites: course.prerequisites ?? [],
      state,
      result,
      failed: failedByCode.get(course.code),
    });
  };
  for (const course of data?.remainingCourses ?? []) {
    put(
      course,
      failedByCode.has(course.code) ? 'failed' : 'remaining',
      failedByCode.get(course.code),
    );
  }
  for (const result of data?.completedCourses ?? []) put(result.course, 'passed', result);
  for (const result of data?.currentCourses ?? []) put(result.course, 'current', result);

  // What each course opens: the courses that list it as a prerequisite
  const opens = new Map();
  for (const node of nodes.values()) {
    for (const code of node.prerequisites) {
      opens.set(code, [...(opens.get(code) ?? []), node.code]);
    }
  }
  for (const node of nodes.values()) node.opens = opens.get(node.code) ?? [];

  const placed = [...nodes.values()].filter((node) => node.semester);
  const unplaced = [...nodes.values()].filter((node) => !node.semester);
  const last = Math.max(0, ...placed.map((node) => node.semester));
  const columns = Array.from({ length: last }, (_, i) => ({
    key: String(i + 1),
    semester: i + 1,
    label: `Sem ${i + 1}`,
    courses: placed
      .filter((node) => node.semester === i + 1)
      .sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true })),
  })).filter((column) => column.courses.length);
  if (unplaced.length) {
    columns.push({ key: 'other', label: 'No semester', courses: unplaced });
  }
  return { nodes, columns };
}

/** One sentence about a course: how it went, what it needs and what it opens */
function describe(node, nodes) {
  if (!node) return null;
  const parts = [];
  if (node.state === 'passed') {
    parts.push(
      `Passed${termText(node.result) ? ` in ${termText(node.result)}` : ''}${node.result?.grade ? ` with ${node.result.grade}` : ''}.`,
    );
  } else if (node.state === 'current') {
    parts.push(
      node.failed
        ? `${labelFor(node.failed.status)} in ${termText(node.failed)}${node.failed.grade ? ` with ${node.failed.grade}` : ''}. Retaking it this term.`
        : 'In progress this term.',
    );
  } else if (node.state === 'failed') {
    parts.push(
      `${labelFor(node.failed?.status ?? 'FAILED')}${termText(node.failed) ? ` in ${termText(node.failed)}` : ''}${node.failed?.grade ? ` with ${node.failed.grade}` : ''}. Not passed since.`,
    );
  } else {
    parts.push(node.semester ? `Not taken yet · semester ${node.semester}.` : 'Not taken yet.');
  }
  const stateWord = (code) => {
    const pre = nodes.get(code);
    if (!pre) return 'not in this curriculum';
    return pre.state === 'current' ? 'this term' : pre.state;
  };
  return {
    text: parts.join(' '),
    needs: node.prerequisites.map((code) => ({ code, note: stateWord(code) })),
    opens: node.opens,
  };
}

const list = (items, render) =>
  items.map((item, index) => (
    <Box component="span" key={item.code ?? item}>
      {index > 0 && (index === items.length - 1 ? ' and ' : ', ')}
      {render(item)}
    </Box>
  ));

function Legend() {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: 'auto auto',
        columnGap: 1.5,
        rowGap: 0.5,
        fontSize: 13,
        color: 'text.secondary',
        flexShrink: 0,
      }}
    >
      {LEGEND.map(([state, label]) => (
        <Box key={state} component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <Box
            component="span"
            aria-hidden
            sx={{
              width: 10,
              height: 10,
              borderRadius: '3px',
              bgcolor: state === 'remaining' ? 'rgba(17,17,17,.12)' : STATE_LOOK[state].bgcolor,
            }}
          />
          {label}
        </Box>
      ))}
    </Box>
  );
}

function CourseCell({ node, role, onEnter, onLeave, onToggle }) {
  // role: 'active' | 'needs' | 'opens' | 'dim' | undefined (nothing picked)
  const opens = role === 'opens';
  const look = opens
    ? {
        bgcolor: '#FFFFFF',
        color: palette.ink[900],
        boxShadow: `inset 0 0 0 1.5px ${palette.ink[900]}`,
      }
    : STATE_LOOK[node.state];
  const ring = role === 'active' ? palette.accent[600] : role === 'needs' ? palette.ink[900] : null;
  const note =
    role === 'needs'
      ? 'needed first'
      : opens
        ? 'opens after'
        : node.state === 'failed' || node.failed
          ? `${node.failed?.grade ?? labelFor(node.failed?.status)}${node.state === 'current' ? ' · retaking' : ''}`
          : null;
  return (
    <ButtonBase
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      onFocus={onEnter}
      onBlur={onLeave}
      onClick={onToggle}
      aria-label={`${node.name}, ${node.code}, ${LEGEND.find(([s]) => s === node.state)[1]}`}
      sx={{
        flex: '1 1 0',
        minHeight: 48,
        minWidth: 0,
        borderRadius: '10px',
        p: '6px 7px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        justifyContent: 'space-between',
        textAlign: 'left',
        fontFamily: 'inherit',
        fontSize: 12,
        fontWeight: 600,
        lineHeight: 1.2,
        overflow: 'hidden',
        transition: 'opacity 200ms, background-color 200ms',
        opacity: role === 'dim' ? 0.28 : 1,
        outline: ring ? `2px solid ${ring}` : 'none',
        outlineOffset: 2,
        ...look,
        '&.Mui-focusVisible': { outline: `2px solid ${palette.accent[600]}`, outlineOffset: 2 },
      }}
    >
      <Box
        component="span"
        sx={{
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          overflowWrap: 'anywhere',
        }}
      >
        {node.name}
      </Box>
      <Box
        component="span"
        sx={{
          fontFamily: monoFamily,
          fontSize: 11,
          fontWeight: 500,
          opacity: 0.85,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {node.code}
        {note && ` · ${note}`}
      </Box>
    </ButtonBase>
  );
}

/** The degree map view of a transcript (`data` = the transcript API answer) */
export default function DegreeMap({ data }) {
  const { nodes, columns } = useMemo(() => buildDegreeMap(data), [data]);
  const [hovered, setHovered] = useState(null);
  const [pinned, setPinned] = useState(null);
  const activeCode = hovered ?? pinned;
  const active = activeCode ? nodes.get(activeCode) : null;
  const needs = new Set(active?.prerequisites ?? []);
  const opens = new Set(active?.opens ?? []);
  const currentSemester = Number(data?.academicSummary?.currentSemester) || null;

  const all = [...nodes.values()];
  const totalHours = all.reduce((sum, node) => sum + node.credits, 0);
  const passedHours = all
    .filter((node) => node.state === 'passed')
    .reduce((sum, node) => sum + node.credits, 0);
  const info = describe(active, nodes);

  const roleOf = (node) => {
    if (!active) return undefined;
    if (node.code === active.code) return 'active';
    if (needs.has(node.code)) return 'needs';
    if (opens.has(node.code)) return 'opens';
    return 'dim';
  };

  if (!all.length) {
    return (
      <Panel>
        <Typography sx={{ fontWeight: 600 }}>No curriculum to map yet</Typography>
        <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 0.5 }}>
          The degree map appears once the student has results or courses in their major&apos;s
          curriculum.
        </Typography>
      </Panel>
    );
  }

  return (
    <>
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', md: '300px minmax(0, 1fr)' },
        }}
      >
        <InkPanel>
          <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.72)' }}>Passed</Typography>
          <Box
            sx={{
              fontFamily: displayFamily,
              fontWeight: 600,
              fontSize: 34,
              lineHeight: 1.15,
              letterSpacing: '-0.04em',
            }}
          >
            <AnimatedNumber value={passedHours} />
            <Box
              component="span"
              sx={{
                fontSize: 15,
                fontWeight: 500,
                letterSpacing: 0,
                color: 'rgba(255,255,255,.6)',
                ml: 0.75,
              }}
            >
              of {totalHours} hours
            </Box>
          </Box>
          <Progress
            dark
            value={totalHours ? passedHours / totalHours : 0}
            sx={{ mt: 1, height: 6 }}
          />
        </InkPanel>
        <Panel
          aria-live="polite"
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            flexWrap: { xs: 'wrap', sm: 'nowrap' },
          }}
        >
          <Box sx={{ flex: 1, minWidth: 0 }}>
            {active ? (
              <>
                <Typography sx={{ fontWeight: 600, fontSize: 15 }}>
                  {active.name} · {active.code}
                  <Box component="span" sx={{ fontWeight: 400, color: 'text.secondary' }}>
                    {' '}
                    · {active.credits} credit hours
                  </Box>
                </Typography>
                <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                  {info.text}
                  {info.needs.length > 0 && (
                    <>
                      {' '}
                      It needs{' '}
                      {list(info.needs, (item) => (
                        <>
                          <Box component="b" sx={{ color: 'text.primary' }}>
                            {item.code}
                          </Box>{' '}
                          ({item.note})
                        </>
                      ))}
                      .
                    </>
                  )}
                  {info.opens.length > 0 && (
                    <>
                      {' '}
                      It opens{' '}
                      {list(info.opens, (code) => (
                        <Box component="b" sx={{ color: 'text.primary' }}>
                          {code}
                        </Box>
                      ))}
                      .
                    </>
                  )}
                </Typography>
              </>
            ) : (
              <>
                <Typography sx={{ fontWeight: 600, fontSize: 15 }}>
                  {all.length} courses over {columns.length} semesters
                </Typography>
                <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                  {LEGEND.map(([state, label]) => {
                    const n = all.filter((node) => node.state === state).length;
                    return `${n} ${label.toLowerCase()}`;
                  }).join(' · ')}
                </Typography>
              </>
            )}
          </Box>
          <Legend />
        </Panel>
      </Box>

      <Panel
        className="page-fill"
        aria-label="Degree map"
        sx={{ p: '14px', display: 'flex', flexDirection: 'column', flex: { md: 1 }, minHeight: 0 }}
      >
        <Box
          role="list"
          onMouseLeave={() => setHovered(null)}
          sx={{
            flex: 1,
            minHeight: 0,
            display: 'grid',
            gridTemplateColumns: `repeat(${columns.length}, minmax(96px, 1fr))`,
            gap: '6px',
            overflow: 'auto',
            p: '3px', // room for the rings
          }}
        >
          {columns.map((column) => {
            const now = column.semester === currentSemester;
            return (
              <Box
                key={column.key}
                role="listitem"
                aria-label={column.label}
                sx={{ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0 }}
              >
                <Typography
                  sx={{
                    fontSize: 12,
                    fontWeight: 600,
                    textAlign: 'center',
                    color: now ? 'text.primary' : 'text.secondary',
                    pb: 0.25,
                  }}
                >
                  {column.label}
                  {now ? ' · now' : ''}
                </Typography>
                {column.courses.map((node) => (
                  <CourseCell
                    key={node.code}
                    node={node}
                    role={roleOf(node)}
                    onEnter={() => setHovered(node.code)}
                    onLeave={() => setHovered(null)}
                    onToggle={() => setPinned((code) => (code === node.code ? null : node.code))}
                  />
                ))}
              </Box>
            );
          })}
        </Box>
        <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 1.25, flexShrink: 0 }}>
          Hover, focus or tap a course to light up what it needs first (ringed) and what it opens
          (outlined). Everything else fades.
        </Typography>
      </Panel>
    </>
  );
}
