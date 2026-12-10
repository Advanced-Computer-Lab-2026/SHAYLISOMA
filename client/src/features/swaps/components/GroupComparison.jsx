import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import LayersOutlined from '@mui/icons-material/LayersOutlined';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { labelFor } from '../../../constants/labels';
import SwapWeeks from './SwapWeeks';
import { changeCount, compareGroups, groupTitle, sessionCount } from '../swapGroups';

const fields = ['Session', 'Group', 'Day', 'Time', 'Room'];
const meetingGrid = {
  display: 'grid',
  gridTemplateColumns: {
    xs: 'minmax(0, 1fr) minmax(0, .5fr) minmax(0, 1fr)',
    sm: 'minmax(0, 1.15fr) minmax(0, .5fr) minmax(0, .7fr) minmax(0, 1.2fr) minmax(0, .8fr)',
  },
  alignItems: 'baseline',
  columnGap: 0.75,
  rowGap: 0.25,
  overflowWrap: 'anywhere',
};

function SessionLines({ slots = [] }) {
  const meetings = slots
    .filter(Boolean)
    .flatMap((slot) =>
      (slot.meetings?.length ? slot.meetings : [null]).map((meeting) => ({ slot, meeting })),
    );
  if (!meetings.length) return <Box sx={{ py: 0.25 }}>—</Box>;

  return meetings.map(({ slot, meeting }, index) => (
    <Box key={index} sx={{ ...meetingGrid, py: 0.25 }}>
      <Box component="span" sx={{ fontWeight: 600 }}>
        {labelFor(slot.type)}
      </Box>
      <span>{slot.groupNumber}</span>
      <span>{meeting ? labelFor(meeting.day) : '—'}</span>
      <span>{meeting ? `${meeting.startTime}–${meeting.endTime}` : '—'}</span>
      <span>{meeting?.room || '—'}</span>
    </Box>
  ));
}

function ScheduleHeading({ children }) {
  return (
    <th scope="col">
      {children}
      <Box sx={{ ...meetingGrid, mt: 0.5, color: 'text.secondary', fontSize: 11, fontWeight: 500 }}>
        {fields.map((field) => (
          <span key={field}>{field}</span>
        ))}
      </Box>
    </th>
  );
}

function byCourse(group) {
  return new Map(
    (group?.items ?? []).map((item) => [item.course?.code ?? String(item.course?._id), item]),
  );
}

/**
 * REQ-36: compare all current and destination meetings using the existing course order
 * and change counts.
 */
export default function GroupComparison({ current, desired, currentLabel = 'Now', desiredLabel }) {
  const rows = compareGroups(current, desired);
  const changed = changeCount(rows);
  const total = sessionCount(rows);
  const target = desiredLabel ?? groupTitle(desired);
  const currentCourses = byCourse(current);
  const desiredCourses = byCourse(desired);

  return (
    <Box sx={{ display: 'contents' }}>
      <Box
        sx={{
          gridArea: 'changes',
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          minWidth: 0,
          borderLeft: { lg: rowRule },
          pl: { lg: 1.5 },
        }}
      >
        <InfoOutlined fontSize="small" sx={{ color: 'accent.700', flexShrink: 0 }} />
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {changed === 0 ? (
            'No session changes.'
          ) : (
            <>
              <Box component="strong" sx={{ color: 'text.primary' }}>
                {changed} of {total} course components change.
              </Box>
              <Box component="span" sx={{ display: 'block' }}>
                Courses stay the same.
              </Box>
            </>
          )}
        </Typography>
      </Box>

      <Box
        sx={{
          gridArea: 'comparison',
          position: 'relative',
          minWidth: 0,
          pt: 1,
          borderTop: rowRule,
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            mb: 1.25,
            minHeight: 28,
          }}
        >
          <LayersOutlined fontSize="small" sx={{ color: 'ember.700' }} />
          <Typography component="h3" variant="h6">
            Course schedule changes
          </Typography>
        </Box>
        <Box
          component="table"
          role="table"
          aria-label={`Changes from ${groupTitle(current)} to ${target}`}
          sx={{
            display: { xs: 'block', md: 'table' },
            width: '100%',
            tableLayout: 'fixed',
            borderCollapse: 'collapse',
            '& thead': { display: { xs: 'none', md: 'table-header-group' }, bgcolor: 'ember.50' },
            '& tbody': { display: { xs: 'block', md: 'table-row-group' } },
            '& tbody tr': {
              display: { xs: 'grid', md: 'table-row' },
              gridTemplateColumns: 'minmax(0, 1fr)',
              borderTop: rowRule,
            },
            '& th, & td': {
              px: 1,
              py: 0.75,
              textAlign: 'left',
              verticalAlign: 'top',
              minWidth: 0,
              fontSize: 13,
            },
            '& .offer-course': { width: { md: '26%' } },
            '& .offer-arrow': {
              display: { xs: 'none', md: 'table-cell' },
              width: '4%',
              textAlign: 'center',
              verticalAlign: 'middle',
            },
          }}
        >
          <thead>
            <tr>
              <th scope="col" className="offer-course">
                Course
              </th>
              <ScheduleHeading>Your current schedule ({groupTitle(current)})</ScheduleHeading>
              <td aria-hidden className="offer-arrow" />
              <ScheduleHeading>Their schedule ({target})</ScheduleHeading>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {rows.map((row) => (
              <tr key={row.code} role="row">
                <td role="cell">
                  <Box
                    sx={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'baseline',
                      gap: 0.75,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    <Box
                      component="span"
                      sx={{
                        px: 1,
                        py: 0.25,
                        borderRadius: 2,
                        bgcolor: 'accent.100',
                        color: 'accent.700',
                        fontWeight: 600,
                      }}
                    >
                      {row.code}
                    </Box>
                    <Box component="span" sx={{ fontWeight: 600 }}>
                      {row.name}
                    </Box>
                  </Box>
                </td>
                <Box component="td" role="cell" sx={{ bgcolor: 'action.hover' }}>
                  <Typography
                    variant="body2"
                    sx={{ display: { md: 'none' }, fontWeight: 600, mb: 0.5 }}
                  >
                    Your current schedule
                  </Typography>
                  {row.sessions.map(({ type }) => (
                    <SessionLines
                      key={type}
                      slots={currentCourses
                        .get(row.code)
                        ?.slots?.filter((slot) => slot?.type === type)}
                    />
                  ))}
                </Box>
                <Box component="td" className="offer-arrow" aria-hidden>
                  <ArrowForwardRounded fontSize="small" sx={{ color: 'ember.700' }} />
                </Box>
                <Box component="td" role="cell" sx={{ bgcolor: 'ember.50' }}>
                  <Typography
                    variant="body2"
                    sx={{ display: { md: 'none' }, fontWeight: 600, color: 'ember.700', mb: 0.5 }}
                  >
                    Their schedule
                  </Typography>
                  {row.sessions.map(({ type }) => (
                    <SessionLines
                      key={type}
                      slots={desiredCourses
                        .get(row.code)
                        ?.slots?.filter((slot) => slot?.type === type)}
                    />
                  ))}
                </Box>
              </tr>
            ))}
          </tbody>
        </Box>
        <SwapWeeks
          current={current}
          desired={desired}
          currentLabel={`${currentLabel} · ${groupTitle(current)}`}
          desiredLabel={target}
        />
      </Box>
    </Box>
  );
}
