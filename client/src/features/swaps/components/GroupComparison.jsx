import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import CalendarTodayRounded from '@mui/icons-material/CalendarTodayRounded';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import LayersOutlined from '@mui/icons-material/LayersOutlined';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { labelFor } from '../../../constants/labels';
import MiniWeek from '../../schedules/components/MiniWeek';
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

function SessionLines({ slot }) {
  if (!slot) return <Box sx={{ py: 0.25 }}>—</Box>;

  // A slot can meet more than once. Each line uses the same fields as the compact comparison.
  const meetings = slot.meetings?.length ? slot.meetings : [null];
  return meetings.map((meeting, index) => (
    <Box key={index} sx={{ ...meetingGrid, py: 0.25 }}>
      <Box component="span" sx={{ fontWeight: 600 }}>
        {labelFor(slot.type)}
      </Box>
      <span>{slot.groupNumber}</span>
      <span>{meeting ? labelFor(meeting.day).slice(0, 3) : '—'}</span>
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
 * REQ-36: an available offer's comparison. Use the existing comparison rows for course order,
 * session order and changed status, and show each meeting field in its own visual column.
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
            pr: '126px',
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
                  {row.sessions.map((session) => (
                    <SessionLines
                      key={session.type}
                      slot={currentCourses
                        .get(row.code)
                        ?.slots?.find((slot) => slot?.type === session.type)}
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
                  {row.sessions.map((session) =>
                    session.changed ? (
                      <Box key={session.type} sx={{ position: 'relative' }}>
                        <SessionLines
                          slot={desiredCourses
                            .get(row.code)
                            ?.slots?.find((slot) => slot?.type === session.type)}
                        />
                        <Box
                          component="span"
                          sx={{
                            position: 'absolute',
                            inset: 0,
                            width: 1,
                            height: 1,
                            overflow: 'hidden',
                            clipPath: 'inset(50%)',
                          }}
                        >
                          (changes)
                        </Box>
                      </Box>
                    ) : (
                      <Box key={session.type} sx={{ py: 0.25, color: 'text.secondary' }}>
                        {labelFor(session.type)} · Same
                      </Box>
                    ),
                  )}
                </Box>
              </tr>
            ))}
          </tbody>
        </Box>
        <Box component="details" sx={{ mt: 1 }}>
          <Box
            component="summary"
            sx={{
              position: 'absolute',
              right: 0,
              top: 0.75,
              cursor: 'pointer',
              fontSize: 13,
              fontWeight: 600,
              py: 0.5,
              px: 0.75,
              borderRadius: 1,
              bgcolor: 'action.hover',
              '&:focus-visible': { outline: '2px solid', outlineColor: 'accent.500' },
            }}
          >
            <CalendarTodayRounded sx={{ fontSize: 14, verticalAlign: 'text-bottom', mr: 0.5 }} />
            Show both weeks
          </Box>
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
              pb: 1,
            }}
          >
            {[
              [`${currentLabel} · ${groupTitle(current)}`, current],
              [target, desired],
            ].map(([label, group]) => (
              <Box key={label} sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: 12.5, fontWeight: 600, mb: 0.75 }}>{label}</Typography>
                <MiniWeek items={group?.items ?? []} />
              </Box>
            ))}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
