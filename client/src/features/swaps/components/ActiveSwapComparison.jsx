import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import CalendarTodayRounded from '@mui/icons-material/CalendarTodayRounded';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import MenuBookRounded from '@mui/icons-material/MenuBookRounded';
import SwapHorizRounded from '@mui/icons-material/SwapHorizRounded';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { labelFor } from '../../../constants/labels';
import MiniWeek from '../../schedules/components/MiniWeek';
import {
  changeCount,
  compareGroups,
  destinationTitle,
  groupTitle,
  sessionCount,
} from '../swapGroups';

const sessionColor = { LECTURE: 'accent.700', TUTORIAL: 'ember.700', LAB: 'success.main' };
const columns = ['Session', 'Day', 'Time', 'Room'];
const meetingGrid = {
  display: 'grid',
  gridTemplateColumns: {
    xs: 'repeat(2, minmax(0, 1fr))',
    sm: 'minmax(0, 1fr) minmax(0, .85fr) minmax(0, 1.15fr) minmax(0, .65fr)',
  },
  columnGap: 0.75,
  rowGap: 0.25,
  overflowWrap: 'anywhere',
};
const courseKey = (item) => item.course?.code ?? String(item.course?._id);

function MeetingList({ slots = [] }) {
  const meetings = slots
    .filter(Boolean)
    .flatMap((slot) => (slot.meetings ?? []).map((meeting) => ({ slot, meeting })));
  if (!meetings.length) return <Typography variant="body2">No meetings</Typography>;
  return (
    <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', fontSize: 12.5 }}>
      {meetings.map(({ slot, meeting }, index) => (
        <Box
          key={index}
          component="li"
          sx={{
            ...meetingGrid,
            py: { xs: 0.5, sm: 0.25 },
            '& + &': { borderTop: { xs: rowRule, sm: 0 } },
          }}
        >
          <Box component="span" sx={{ fontWeight: 600, color: sessionColor[slot.type] }}>
            {labelFor(slot.type)} {slot.groupNumber}
          </Box>
          <span>{labelFor(meeting.day)}</span>
          <span>
            {meeting.startTime}–{meeting.endTime}
          </span>
          <span>{meeting.room || '—'}</span>
        </Box>
      ))}
    </Box>
  );
}

function ScheduleColumnHeading({ children, replacement }) {
  return (
    <Box
      component="th"
      scope="col"
      sx={{ width: '36%', color: replacement ? 'ember.700' : 'text.primary' }}
    >
      {children}
      <Box sx={{ ...meetingGrid, mt: 0.5, color: 'text.secondary', fontSize: 12, fontWeight: 500 }}>
        {columns.map((column) => (
          <span key={column}>{column}</span>
        ))}
      </Box>
    </Box>
  );
}

function ScheduleCell({ slots, replacement }) {
  return (
    <Box component="td" role="cell" sx={{ bgcolor: replacement ? 'ember.50' : 'action.hover' }}>
      <Typography
        variant="body2"
        sx={{
          display: { xs: 'block', md: 'none' },
          fontWeight: 600,
          mb: 0.5,
          color: replacement ? 'ember.700' : 'text.primary',
        }}
      >
        {replacement ? 'New schedule' : 'Current schedule'}
      </Typography>
      <MeetingList slots={slots} />
    </Box>
  );
}

function AllCourses({ current, desired, title, rows }) {
  const currentCourses = new Map((current.items ?? []).map((item) => [courseKey(item), item]));
  const desiredCourses = new Map((desired.items ?? []).map((item) => [courseKey(item), item]));
  return (
    <Box
      component="table"
      role="table"
      aria-label={`Schedule comparison for ${title}`}
      sx={{
        display: { xs: 'block', md: 'table' },
        width: '100%',
        tableLayout: 'fixed',
        borderCollapse: 'collapse',
        '& thead': { display: { xs: 'none', md: 'table-header-group' } },
        '& tbody': { display: { xs: 'block', md: 'table-row-group' } },
        '& tbody tr': {
          display: { xs: 'grid', md: 'table-row' },
          gridTemplateColumns: 'minmax(0, 1fr)',
          borderTop: rowRule,
        },
        '& th, & td': { textAlign: 'left', verticalAlign: 'top', px: 1, py: 0.75, minWidth: 0 },
        '& th': { fontSize: 13 },
        '& .active-swap-arrow': {
          display: { xs: 'none', md: 'table-cell' },
          textAlign: 'center',
          verticalAlign: 'middle',
        },
      }}
    >
      <thead>
        <tr>
          <Box component="th" scope="col" sx={{ width: '24%' }}>
            Course
          </Box>
          <ScheduleColumnHeading>Current schedule (your group)</ScheduleColumnHeading>
          <Box component="td" aria-hidden sx={{ width: '4%' }} />
          <ScheduleColumnHeading replacement>New schedule (after swap)</ScheduleColumnHeading>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map(({ code, name }) => (
          <tr key={code} role="row">
            <td role="cell">
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <MenuBookRounded fontSize="small" sx={{ color: 'accent.700' }} />
                <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {code}
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    {name}
                  </Typography>
                </Box>
              </Box>
            </td>
            <ScheduleCell slots={currentCourses.get(code)?.slots} />
            <Box component="td" className="active-swap-arrow" aria-hidden>
              <ArrowForwardRounded fontSize="small" sx={{ color: 'ember.700' }} />
            </Box>
            <ScheduleCell slots={desiredCourses.get(code)?.slots} replacement />
          </tr>
        ))}
      </tbody>
    </Box>
  );
}

// REQ-38: this comparison reads the same schedules as the existing active-request view.
export default function ActiveSwapComparison({ current, desiredGroups }) {
  const comparisons = desiredGroups.map((desired) => ({
    desired,
    title: destinationTitle(desired, desiredGroups),
    rows: compareGroups(current, desired),
  }));
  const currentCodes = new Set((current.items ?? []).map(courseKey));
  return (
    <Box
      component="details"
      sx={{ mt: 1.5, '&[open] > summary .active-swap-chevron': { transform: 'rotate(180deg)' } }}
    >
      <Box
        component="summary"
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 1,
          cursor: 'pointer',
          p: 1,
          borderRadius: 1.5,
          bgcolor: 'ember.50',
          '&:focus-visible': { outline: '2px solid', outlineColor: 'accent.500' },
        }}
      >
        <SwapHorizRounded fontSize="small" sx={{ color: 'ember.700' }} />
        <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>
          See what would change
        </Typography>
        <Box component="span" sx={{ color: 'text.secondary', fontSize: 12.5, flex: '1 1 230px' }}>
          {comparisons.map(({ desired, title, rows }) => {
            const desiredCodes = new Set((desired.items ?? []).map(courseKey));
            const sameCourses =
              currentCodes.size > 0 &&
              currentCodes.size === desiredCodes.size &&
              [...currentCodes].every((code) => desiredCodes.has(code));
            return (
              <Box key={desired.template} component="span" sx={{ display: 'block' }}>
                {comparisons.length > 1 ? `${title} · ` : ''}
                {changeCount(rows)} of {sessionCount(rows)} course components change.
                {sameCourses && ' Courses stay the same.'}
              </Box>
            );
          })}
        </Box>
        <ExpandMoreRounded
          className="active-swap-chevron"
          fontSize="small"
          sx={{ ml: 'auto', color: 'ember.700' }}
        />
      </Box>
      {comparisons.map(({ desired, title, rows }) => (
        <Box key={desired.template} sx={{ mt: 1.25 }}>
          {comparisons.length > 1 && (
            <Typography component="h3" variant="h6">
              If you move to {title}
            </Typography>
          )}
          {rows.length > 0 ? (
            <AllCourses current={current} desired={desired} title={title} rows={rows} />
          ) : (
            <Typography variant="body2" sx={{ color: 'text.secondary', py: 1 }}>
              No courses to compare.
            </Typography>
          )}
          <Box component="details" sx={{ mt: 1, borderTop: rowRule, pt: 1 }}>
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
              <CalendarTodayRounded
                aria-hidden
                sx={{ fontSize: 15, verticalAlign: 'text-bottom', mx: 0.5 }}
              />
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
                  Current · {groupTitle(current)}
                </Typography>
                <MiniWeek items={current.items ?? []} />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ mb: 0.5 }}>
                  New · {title}
                </Typography>
                <MiniWeek items={desired.items ?? []} />
              </Box>
            </Box>
          </Box>
        </Box>
      ))}
    </Box>
  );
}
