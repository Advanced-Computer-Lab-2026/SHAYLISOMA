import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import MenuBookRounded from '@mui/icons-material/MenuBookRounded';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { Pager } from '../../../components/layout/DenseTable';
import { Panel } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { labelFor } from '../../../constants/labels';
import { tones } from '../../../theme/tokens';
import MiniWeek from '../../schedules/components/MiniWeek';
import { changeCount, compareGroups, groupTitle, sessionCount } from '../swapGroups';

const headings = ['Session', 'Day', 'Time', 'Room'];
const sessionColor = { LECTURE: 'accent.700', TUTORIAL: 'ember.700', LAB: 'success.main' };
const columns = [13, 12, 14, 9, 4, 13, 12, 14, 9];

// The existing comparison counts sessions by type. The table also shows every assigned
// meeting, including additional meetings or slots of the same type.
function meetingsFor(group, courseCode, type) {
  return (group.items ?? [])
    .filter((item) => (item.course?.code ?? String(item.course?._id)) === courseCode)
    .flatMap((item) =>
      (item.slots ?? [])
        .filter((slot) => slot?.type === type)
        .flatMap((slot) => {
          const session = `${labelFor(type)} ${slot.groupNumber}`;
          return slot.meetings?.length
            ? slot.meetings.map((meeting) => ({ session, meeting }))
            : [{ session }];
        }),
    );
}

function MeetingCells({ entry, type }) {
  const meeting = entry?.meeting;
  return (
    <>
      <Box component="td" sx={{ color: sessionColor[type], fontWeight: 600 }}>
        {entry?.session ?? '—'}
      </Box>
      <td>{meeting ? labelFor(meeting.day) : '—'}</td>
      <td>{meeting ? `${meeting.startTime}–${meeting.endTime}` : '—'}</td>
      <td>{meeting?.room || '—'}</td>
    </>
  );
}

function CourseMeetings({ course, current, desired, fromTitle, toTitle }) {
  return (
    <Box
      component="table"
      aria-label={`${course.code} schedule comparison`}
      sx={{
        width: '100%',
        display: { xs: 'block', md: 'table' },
        borderCollapse: 'collapse',
        tableLayout: 'fixed',
        fontSize: 13,
        '& th, & td': {
          px: { xs: 0.5, sm: 1 },
          py: 0.75,
          textAlign: 'left',
          overflowWrap: 'anywhere',
        },
        '& colgroup': { display: { xs: 'none', md: 'table-column-group' } },
        '& thead': { display: { xs: 'none', md: 'table-header-group' } },
        '& tbody': { display: { xs: 'block', md: 'table-row-group' } },
        '& thead th[scope="col"]': { fontWeight: 500, color: 'text.secondary' },
        '& tbody tr': {
          display: { xs: 'grid', md: 'table-row' },
          gridTemplateColumns: {
            xs: 'repeat(2, minmax(0, 1fr))',
            sm: 'minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.25fr) minmax(0, .75fr)',
          },
          borderTop: rowRule,
        },
        '& .swap-side-label': {
          display: { xs: 'block', md: 'none' },
          gridColumn: '1 / -1',
          fontWeight: 600,
        },
        '& .swap-row-arrow': { display: { xs: 'none', md: 'table-cell' }, textAlign: 'center' },
      }}
    >
      <colgroup>
        {columns.map((width, index) => (
          <col key={index} style={{ width: `${width}%` }} />
        ))}
      </colgroup>
      <thead>
        <tr>
          <Box component="th" colSpan={4} sx={{ bgcolor: 'accent.100', color: 'accent.700' }}>
            {fromTitle}
          </Box>
          <td aria-hidden="true" />
          <Box component="th" colSpan={4} sx={{ bgcolor: 'ember.100', color: 'ember.700' }}>
            {toTitle}
          </Box>
        </tr>
        <tr>
          {headings.map((label) => (
            <th key={label} scope="col">
              {label}
            </th>
          ))}
          <td aria-hidden="true" />
          {headings.map((label) => (
            <th key={label} scope="col">
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {course.sessions.flatMap(({ type }) => {
          const from = meetingsFor(current, course.code, type);
          const to = meetingsFor(desired, course.code, type);
          return Array.from({ length: Math.max(from.length, to.length) }, (_, index) => (
            <tr key={`${type}-${index}`}>
              <Box component="td" className="swap-side-label" sx={{ color: 'accent.700' }}>
                {fromTitle}
              </Box>
              <MeetingCells entry={from[index]} type={type} />
              <Box component="td" className="swap-row-arrow" aria-hidden="true">
                <ArrowForwardRounded sx={{ fontSize: 16, verticalAlign: 'middle' }} />
              </Box>
              <Box component="td" className="swap-side-label" sx={{ color: 'ember.700' }}>
                {toTitle}
              </Box>
              <MeetingCells entry={to[index]} type={type} />
            </tr>
          ));
        })}
      </tbody>
    </Box>
  );
}

export default function RequestSwapComparison({
  current,
  desired,
  desiredTitle,
  chosen,
  proposalStatus,
}) {
  const [position, setPosition] = useState({ group: desired._id, page: 1 });
  const sameGroup = position.group === desired._id;
  if (!sameGroup) setPosition({ group: desired._id, page: 1 });
  const rows = compareGroups(current, desired);
  const page = sameGroup ? Math.min(position.page, Math.max(rows.length, 1)) : 1;
  const course = rows[page - 1];
  const currentTitle = groupTitle(current, { withTutorial: true });
  const fromLabel = proposalStatus && proposalStatus !== 'PENDING' ? 'Original' : 'Current';
  const toLabel =
    proposalStatus === 'COMPLETED'
      ? 'Assigned'
      : proposalStatus
        ? 'Proposed'
        : chosen
          ? 'New'
          : 'Preview';

  return (
    <Box sx={{ mt: 2, minWidth: 0 }}>
      <Box
        sx={{
          display: 'grid',
          gap: 1.5,
          alignItems: 'center',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            sm: 'minmax(0, 1fr) auto minmax(0, 1.5fr) minmax(0, 1fr)',
          },
          bgcolor: 'action.hover',
          borderRadius: 2,
          p: 1.5,
        }}
      >
        <Box>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {fromLabel} schedule
          </Typography>
          <Typography variant="h5" sx={{ color: 'accent.700' }}>
            {currentTitle}
          </Typography>
        </Box>
        <ArrowForwardRounded aria-hidden sx={{ display: { xs: 'none', sm: 'block' } }} />
        <Box sx={{ overflowWrap: 'anywhere' }}>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {toLabel} schedule{!proposalStatus && !chosen && ' � not selected'}
          </Typography>
          <Typography variant="h5" sx={{ color: 'ember.700' }}>
            {desiredTitle}
          </Typography>
        </Box>
        <Box sx={{ borderLeft: { sm: rowRule }, pl: { sm: 1.5 } }}>
          <Typography variant="body2" sx={{ color: 'ember.700', fontWeight: 600 }}>
            {changeCount(rows)} of {sessionCount(rows)} course components change
          </Typography>
          {course && (
            <Box
              component="span"
              sx={{
                display: 'inline-block',
                mt: 0.5,
                px: 1,
                py: 0.25,
                borderRadius: 2,
                bgcolor: tones.green.bg,
                color: 'success.main',
                fontSize: 12.5,
                fontWeight: 600,
              }}
            >
              Same courses
            </Box>
          )}
        </Box>
      </Box>

      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          mt: 2,
          mb: 1,
        }}
      >
        <Typography component="h3" variant="h6">
          Schedule comparison
        </Typography>
        {course && (
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 1,
              minWidth: 0,
              '& nav': { flexWrap: 'wrap' },
              '& [aria-current="page"]': { bgcolor: 'ember.700' },
            }}
          >
            <Typography role="status" variant="body2" sx={{ color: 'text.secondary' }}>
              Course {page} of {rows.length}
            </Typography>
            {rows.length > 1 && (
              <Pager
                page={page}
                pages={rows.length}
                onChange={(next) => setPosition({ group: desired._id, page: next })}
              />
            )}
          </Box>
        )}
      </Box>

      <Panel sx={{ p: { xs: 1.5, sm: 2 } }}>
        {course ? (
          <>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
              <MenuBookRounded aria-hidden sx={{ color: 'ember.700' }} />
              <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  {course.code}
                </Typography>
                <Typography component="h4" variant="h5">
                  {course.name}
                </Typography>
              </Box>
            </Box>
            <CourseMeetings
              course={course}
              current={current}
              desired={desired}
              fromTitle={`${fromLabel} (${currentTitle})`}
              toTitle={`${toLabel} (${desiredTitle})`}
            />
          </>
        ) : (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            No courses to compare.
          </Typography>
        )}
        <Box component="details" sx={{ mt: 1, pt: 1, borderTop: rowRule }}>
          <Box
            component="summary"
            sx={{
              cursor: 'pointer',
              color: 'accent.700',
              fontSize: 13,
              fontWeight: 600,
              '&:focus-visible': { outline: '2px solid', outlineColor: 'accent.500' },
            }}
          >
            Show both weeks
          </Box>
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              mt: 1,
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ mb: 0.5 }}>
                {fromLabel} · {currentTitle}
              </Typography>
              <MiniWeek items={current.items ?? []} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ mb: 0.5 }}>
                {toLabel} · {desiredTitle}
              </Typography>
              <MiniWeek items={desired.items ?? []} />
            </Box>
          </Box>
        </Box>
      </Panel>
    </Box>
  );
}
