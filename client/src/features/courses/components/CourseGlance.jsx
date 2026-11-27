import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import StatusChip from '../../../components/common/StatusChip';
import { InkPanel, InkRow, Panel, Progress } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { displayFamily, monoFamily, palette } from '../../../theme/tokens';
import { academicTermsApi } from '../../academicTerms/api';
import { offeringsApi } from '../../offerings/api';
import { SessionPill } from './SessionPills';

const mono = { fontFamily: monoFamily, fontSize: 13 };

// The course at a glance (the black card) and its offering this term: shared by the catalogue
// (the selected row) and the course's own page.

function CodeTag({ children }) {
  return (
    <Box
      component="span"
      sx={{
        fontFamily: monoFamily,
        fontSize: 12,
        fontWeight: 600,
        px: 1,
        py: 0.25,
        borderRadius: 999,
        bgcolor: 'var(--advisa-ink-card-tint, rgba(255,255,255,.14))',
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </Box>
  );
}

const tags = (codes) =>
  codes.length ? (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, justifyContent: 'flex-end' }}>
      {codes.slice(0, 4).map((code) => (
        <CodeTag key={code}>{code}</CodeTag>
      ))}
      {codes.length > 4 && <CodeTag>+{codes.length - 4}</CodeTag>}
    </Box>
  ) : (
    'None'
  );

// The black card: the selected course at a glance
export function SelectedCourse({ course, catalogue, onOpen, actions = true }) {
  const opensUp = (catalogue ?? [])
    .filter((other) => other.prerequisites?.includes(course.code))
    .map((other) => other.code);
  return (
    <InkPanel aria-label={`${course.code} at a glance`}>
      <Box
        sx={{
          fontFamily: monoFamily,
          fontSize: 12,
          color: 'var(--advisa-ink-card-muted, rgba(255,255,255,.72))',
        }}
      >
        {course.code} · {labelFor(course.type)} · semester {course.recommendedSemester ?? '—'}
      </Box>
      <Typography
        sx={{
          fontFamily: displayFamily,
          fontWeight: 600,
          fontSize: 26,
          letterSpacing: '-0.03em',
          lineHeight: 1.2,
          my: 0.75,
          overflowWrap: 'anywhere',
        }}
      >
        {course.name}
      </Typography>
      <InkRow label="Credit hours" value={course.creditHours} />
      <InkRow
        label="Lecture · tutorial · lab hours"
        value={`${course.lectureHours ?? 0} · ${course.tutorialHours ?? 0} · ${course.labHours ?? 0}`}
      />
      <InkRow label="Needs first" value={tags(course.prerequisites ?? [])} />
      <InkRow label="Opens up" value={catalogue ? tags(opensUp) : '…'} />
      {actions && (
        <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
          <Button
            component={RouterLink}
            to={`/courses/${course._id}/edit`}
            variant="contained"
            sx={{
              flex: 1,
              bgcolor: palette.ember[500],
              color: palette.ink[900],
              '&:hover': { bgcolor: palette.ember[300] },
            }}
          >
            Edit course
          </Button>
          <Button
            variant="outlined"
            onClick={onOpen}
            sx={{ flex: 1, color: 'var(--advisa-ink-card-fg, #FFFFFF)' }}
          >
            Open course
          </Button>
        </Box>
      )}
    </InkPanel>
  );
}

// The course's offering in the current term: published or not, its groups and seats
export function ThisTerm({ course }) {
  const { data, loading, error } = useFetch(async () => {
    const [terms, offerings] = await Promise.all([
      academicTermsApi.list(1),
      offeringsApi.list({ search: course.code, limit: 100 }),
    ]);
    const current = (terms.data ?? []).find((term) => term.isCurrent);
    const mine = (offerings.data ?? []).filter((offering) => offering.course === course._id);
    const here = current && mine.find((offering) => offering.term === current._id);
    const details = here ? (await offeringsApi.getById(here._id)).data : null;
    return { data: { current, count: mine.length, offering: details } };
  }, [course._id]);

  const slots = data?.offering?.slots ?? [];
  const capacity = slots
    .filter((slot) => slot.type === 'LECTURE')
    .reduce((sum, slot) => sum + (slot.capacity ?? 0), 0);
  const taken = slots
    .filter((slot) => slot.type === 'LECTURE')
    .reduce((sum, slot) => sum + (slot.assignedCount ?? 0), 0);
  const groups = ['LECTURE', 'TUTORIAL', 'LAB']
    .map((type) => [type, slots.filter((slot) => slot.type === type).length])
    .filter(([, count]) => count);

  const line = (label, value) => (
    <Box
      key={label}
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 1.5,
        py: 1,
        borderTop: rowRule,
        fontSize: 14,
      }}
    >
      <span>{label}</span>
      {value}
    </Box>
  );

  return (
    <Panel aria-label="This term">
      <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600, mb: 0.75 }}>
        {data?.current ? `This term · ${data.current.name}` : 'This term'}
      </Typography>
      {loading ? (
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>Loading…</Typography>
      ) : error ? (
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
          The offerings could not be loaded.
        </Typography>
      ) : !data?.current ? (
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
          No term is marked as current.
        </Typography>
      ) : (
        <>
          {line(
            'Offering',
            data.offering ? (
              <StatusChip
                size="small"
                status={data.offering.isPublished ? 'PUBLISHED' : 'UNPUBLISHED'}
                label={data.offering.isPublished ? 'Published' : 'Draft'}
              />
            ) : (
              <Box component="span" sx={{ color: 'text.secondary', fontSize: 13 }}>
                Not offered this term
              </Box>
            ),
          )}
          {data.offering &&
            line(
              'Groups',
              groups.length ? (
                <Box sx={{ display: 'flex', gap: 0.5 }}>
                  {groups.map(([type, count]) => (
                    <SessionPill key={type} type={type} title={`${labelFor(type)} groups`}>
                      {count}
                    </SessionPill>
                  ))}
                </Box>
              ) : (
                <Box component="span" sx={{ color: 'text.secondary', fontSize: 13 }}>
                  None yet
                </Box>
              ),
            )}
          {data.offering &&
            capacity > 0 &&
            line(
              'Lecture seats taken',
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Progress value={taken / capacity} sx={{ width: 70 }} />
                <Box component="span" sx={{ ...mono, fontVariantNumeric: 'tabular-nums' }}>
                  {taken} / {capacity}
                </Box>
              </Box>,
            )}
          {line('Offerings in all terms', <b>{data.count}</b>)}
          {data.offering && (
            <Button
              component={RouterLink}
              to={`/course-offerings/${data.offering._id}`}
              variant="outlined"
              size="small"
              sx={{ mt: 1 }}
            >
              Open this term&apos;s offering
            </Button>
          )}
        </>
      )}
    </Panel>
  );
}
