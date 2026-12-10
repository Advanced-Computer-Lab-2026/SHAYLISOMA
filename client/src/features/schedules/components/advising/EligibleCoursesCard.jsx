import { bachelorCourseLimitReason } from './bachelorLimits';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useEffect, useId, useRef, useState } from 'react';
import ErrorState from '../../../../components/common/ErrorState';
import FilterBar from '../../../../components/common/FilterBar';
import LoadingState from '../../../../components/common/LoadingState';
import StatusChip from '../../../../components/common/StatusChip';
import { rowRule } from '../../../../components/layout/surfaceTokens';
import { labelFor } from '../../../../constants/labels';

const REASONS = {
  COMPLETED: 'Already completed',
  IN_PROGRESS: 'Being taken this term',
  NOT_OFFERED_IN_SEASON: 'Not offered this season',
  NO_PUBLISHED_OFFERING: 'No published offering this term',
  LATER_SEMESTER: 'A later semester',
  MISSING_PREREQUISITES: 'Missing prerequisites',
};

const rowLayout = {
  display: 'grid',
  gridTemplateColumns: {
    xs: 'minmax(0, 1fr)',
    md: 'minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1.15fr) auto',
  },
  alignItems: 'center',
  px: { xs: 2, sm: 3 },
  py: 1.25,
  gap: { xs: 0.75, md: 1.5 },
};

function eligibilityText(course, excluded) {
  if (excluded) {
    const reason = REASONS[course.reason] ?? labelFor(course.reason);
    return [reason, ...(course.missingPrerequisites ?? [])].filter(Boolean).join(' · ');
  }
  return course.prerequisites?.length
    ? 'Prerequisites: ' + course.prerequisites.join(', ')
    : 'No prerequisites';
}

// REQ-70 / REQ-71: the server supplies eligibility. The draft still adds and places groups separately.
export default function EligibleCoursesCard({
  studentId,
  api,
  onConnectionFailure,
  studentName,
  remainingHours,
  draftCourseIds,
  bachelorCounts,
  onAdd,
  blockedReason,
  onClose,
}) {
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [showExcluded, setShowExcluded] = useState(false);
  const [adding, setAdding] = useState(null);
  const [lastAdded, setLastAdded] = useState(null);
  const titleId = useId();
  const results = useRef(null);
  const addPending = useRef(false);
  const fullScreen = useMediaQuery(useTheme().breakpoints.down('sm'));
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const loading = result?.attempt !== attempt;
  const { data, error } = loading ? {} : result;

  useEffect(() => {
    let active = true;
    api.eligibleCourses(studentId).then(
      (response) => {
        if (active) setResult({ attempt, data: response.data });
      },
      (error) => {
        if (active) setResult({ attempt, error });
      },
    );
    return () => {
      active = false;
    };
  }, [api, studentId, attempt, onConnectionFailure]);

  function reload() {
    api.invalidateEligible();
    setAttempt((value) => value + 1);
  }

  const eligible = data?.eligible ?? [];
  const excluded = data?.excluded ?? [];
  const types = [
    ...new Set([...eligible, ...excluded].map((course) => course.type).filter(Boolean)),
  ];
  const query = search.trim().toLowerCase();
  const matches = (course) =>
    (!type || course.type === type) &&
    (!query || [course.name, course.code].some((value) => value?.toLowerCase().includes(query)));
  const eligibleRows = eligible.filter(matches);
  const excludedRows = excluded.filter(matches);
  const rows = showExcluded ? [...eligibleRows, ...excludedRows] : eligibleRows;
  const scrollToTop = () => results.current?.scrollTo(0, 0);

  async function add(course) {
    if (addPending.current) return;
    addPending.current = true;
    setAdding(course._id);
    setLastAdded(null);
    try {
      await onAdd(course);
      setLastAdded(course);
    } finally {
      addPending.current = false;
      setAdding(null);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      fullScreen={fullScreen}
      maxWidth={false}
      aria-labelledby={titleId}
      slotProps={{
        paper: {
          sx: {
            width: { xs: '100%', sm: '86vw' },
            maxWidth: { sm: 1180 },
            height: { sm: 'min(74vh, 720px)' },
          },
        },
      }}
    >
      <DialogTitle id={titleId}>
        {blockedReason ? 'View eligible courses' : 'Add eligible courses'}
      </DialogTitle>
      <Box sx={{ px: { xs: 2, sm: 3 }, pb: 1.25, borderBottom: rowRule }}>
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.25 }} aria-live="polite">
          {[
            studentName,
            typeof remainingHours === 'number' &&
              (remainingHours < 0
                ? `${-remainingHours} credit hours over the limit`
                : `${remainingHours} credit hours remaining`),
          ]
            .filter(Boolean)
            .join(' · ')}
        </Typography>
        <FilterBar
          sx={{ mb: 0 }}
          values={{ search, type }}
          onChange={(next) => {
            setSearch(next.search);
            setType(next.type);
            scrollToTop();
          }}
          searchDelay={0}
          searchLabel="Search courses"
          searchPlaceholder="Search by course name or code"
          clearValues={{ type: '' }}
          filters={
            types.length > 1
              ? [
                  {
                    name: 'type',
                    label: 'Course type',
                    emptyLabel: 'All types',
                    options: types.map((value) => ({ value, label: labelFor(value) })),
                  },
                ]
              : []
          }
        />
        {blockedReason ? (
          <Typography variant="body2" sx={{ mt: 1, color: 'warning.main' }}>
            {blockedReason}
          </Typography>
        ) : (
          <Typography variant="body2" sx={{ mt: 1, color: 'text.secondary' }} aria-live="polite">
            {lastAdded && draftCourseIds.has(String(lastAdded._id))
              ? `${lastAdded.code} added to the draft. Choose its groups in the builder.`
              : 'After adding a course, choose its groups in the builder.'}
          </Typography>
        )}
      </Box>
      <DialogContent ref={results} sx={{ px: 0, py: 0, minHeight: 0 }}>
        {loading ? (
          <Box sx={{ p: 2 }}>
            <LoadingState variant="table" columns={3} />
          </Box>
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : (
          <>
            {rows.length ? (
              <Box component="ul" aria-label="Courses" sx={{ m: 0, p: 0, listStyle: 'none' }}>
                {rows.map((course) => {
                  const inDraft = draftCourseIds.has(String(course._id));
                  const unavailable = Boolean(course.reason);
                  const exceedsRemainingHours =
                    typeof remainingHours === 'number' && course.creditHours > remainingHours;
                  const addLimitReason =
                    bachelorCourseLimitReason(bachelorCounts, course) ??
                    (exceedsRemainingHours ? 'Exceeds hours left' : null);
                  const status = inDraft ? 'In draft' : unavailable ? 'Unavailable' : 'Eligible';
                  return (
                    <Box
                      component="li"
                      key={course._id}
                      sx={{
                        ...rowLayout,
                        borderBottom: rowRule,
                        overflowWrap: 'anywhere',
                        '&:hover, &:focus-within': { bgcolor: 'action.hover' },
                      }}
                    >
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 600 }}>{course.name}</Typography>
                        <Typography variant="mono" sx={{ color: 'text.secondary' }}>
                          {course.code}
                        </Typography>
                      </Box>
                      <Typography variant="body2">
                        {[
                          typeof course.creditHours === 'number' && `${course.creditHours} credits`,
                          course.type && labelFor(course.type),
                          (course.semester ?? course.recommendedSemester) &&
                            `Semester ${course.semester ?? course.recommendedSemester}`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Typography>
                      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                        {eligibilityText(course, unavailable)}
                      </Typography>
                      <Box
                        sx={{
                          display: 'flex',
                          gap: 0.75,
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          justifyContent: { md: 'flex-end' },
                        }}
                      >
                        <StatusChip
                          status={inDraft ? 'APPROVED' : unavailable ? 'NOT_STARTED' : 'ACTIVE'}
                          label={status}
                          size="small"
                        />
                        {!inDraft && !unavailable && onAdd && addLimitReason && (
                          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                            {addLimitReason}
                          </Typography>
                        )}
                        {!inDraft && !unavailable && onAdd && !addLimitReason && (
                          <Button
                            variant="outlined"
                            size="small"
                            loading={adding === course._id}
                            disabled={Boolean(adding)}
                            aria-label={'Add ' + course.code}
                            onClick={() => add(course)}
                          >
                            Add
                          </Button>
                        )}
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            ) : (
              <Typography role="status" variant="body2" sx={{ p: 3 }}>
                {search || type ? 'No courses match these filters.' : 'No other eligible courses.'}
              </Typography>
            )}
          </>
        )}
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', justifyContent: 'space-between', borderTop: rowRule }}>
        {excludedRows.length > 0 || showExcluded ? (
          <Button
            size="small"
            onClick={() => {
              setShowExcluded(!showExcluded);
              scrollToTop();
            }}
            aria-pressed={showExcluded}
          >
            {showExcluded
              ? 'Hide unavailable courses'
              : `Show unavailable courses (${excludedRows.length})`}
          </Button>
        ) : (
          <span />
        )}
        <Button variant="outlined" onClick={onClose}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
