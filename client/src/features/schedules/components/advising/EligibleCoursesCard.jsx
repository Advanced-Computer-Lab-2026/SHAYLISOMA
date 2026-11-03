import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Collapse from '@mui/material/Collapse';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import DataTable from '../../../../components/common/DataTable';
import ErrorState from '../../../../components/common/ErrorState';
import LoadingState from '../../../../components/common/LoadingState';
import StatusChip from '../../../../components/common/StatusChip';
import { labelFor } from '../../../../constants/labels';
import { useFetch } from '../../../../hooks/useFetch';
import { schedulesApi } from '../../api';

// REQ-70: why a course is not eligible (the server sends the first rule that applies)
const REASONS = {
  COMPLETED: 'Already completed',
  IN_PROGRESS: 'Being taken this term',
  NOT_OFFERED_IN_SEASON: 'Not offered this season',
  NO_PUBLISHED_OFFERING: 'No published offering this term',
  LATER_SEMESTER: 'A later semester',
  MISSING_PREREQUISITES: 'Missing prerequisites',
};

const courseColumn = {
  field: 'code',
  headerName: 'Course',
  sortable: true,
  wrap: true,
  render: (row) => (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="mono" component="p">
        {row.code}
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {row.name}
      </Typography>
    </Box>
  ),
};
const semesterColumn = {
  field: 'semester',
  headerName: 'Semester',
  sortable: true,
  numeric: true,
  render: (row) => row.semester ?? row.recommendedSemester ?? '—',
};
const prerequisitesText = (codes) => (codes?.length ? codes.join(', ') : 'None');

/**
 * REQ-70: the other courses (not the mandatory ones) the advising student may take in the
 * draft's term, plus the courses left out and why. With `onAdd` (REQ-71, Person 8) each course not
 * in the draft gets an Add button.
 */
export default function EligibleCoursesCard({ studentId, draftCourseIds = new Set(), onAdd }) {
  const [showExcluded, setShowExcluded] = useState(false);
  const [adding, setAdding] = useState(null);
  const { data, loading, error, reload } = useFetch(
    () => schedulesApi.eligibleCourses(studentId),
    [studentId],
  );

  const eligibleColumns = [
    courseColumn,
    { field: 'creditHours', headerName: 'Credit hours', sortable: true, numeric: true },
    { field: 'type', headerName: 'Type', render: (row) => labelFor(row.type) },
    semesterColumn,
    {
      field: 'prerequisites',
      headerName: 'Prerequisites',
      wrap: true,
      render: (row) => prerequisitesText(row.prerequisites),
    },
    {
      field: 'inDraft',
      headerName: 'Draft',
      render: (row) =>
        draftCourseIds.has(String(row._id)) ? (
          <StatusChip status="APPROVED" label="In draft" size="small" />
        ) : onAdd ? (
          <Button
            size="small"
            variant="outlined"
            disabled={Boolean(adding)}
            startIcon={adding === row._id ? <CircularProgress size={14} color="inherit" /> : null}
            onClick={async () => {
              setAdding(row._id);
              try {
                await onAdd(row);
              } finally {
                setAdding(null);
              }
            }}
          >
            Add
          </Button>
        ) : (
          '—'
        ),
    },
  ];

  const excludedColumns = [
    courseColumn,
    semesterColumn,
    {
      field: 'reason',
      headerName: 'Why not eligible',
      wrap: true,
      render: (row) =>
        row.reason === 'MISSING_PREREQUISITES'
          ? `${REASONS[row.reason]}: ${row.missingPrerequisites.join(', ')}`
          : (REASONS[row.reason] ?? labelFor(row.reason)),
    },
  ];

  return (
    // A section, not a Card: the tables are glass cards themselves (never nest two, §7.1)
    <Box component="section">
      <Typography variant="h6">Other eligible courses</Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5, mb: 2 }}>
        {data?.term
          ? `Courses this student may take in ${labelFor(data.term.season)} ${data.term.academicYear}, besides the mandatory ones. `
          : ''}
        Completed courses, unmet prerequisites, courses not offered this season and later semesters
        are left out.
      </Typography>

      {loading && !data ? (
        <LoadingState variant="table" columns={4} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <>
          <DataTable
            columns={eligibleColumns}
            rows={data?.eligible ?? []}
            emptyTitle="No other eligible courses"
            emptyDescription="Every course this student could take this term is completed, mandatory or not open to them yet."
            pageSize={10}
          />
          {data?.excluded?.length > 0 && (
            <Box sx={{ mt: 2 }}>
              <Button
                variant="text"
                color="inherit"
                onClick={() => setShowExcluded((open) => !open)}
                aria-expanded={showExcluded}
                endIcon={
                  <ExpandMoreRounded
                    sx={{
                      transform: showExcluded ? 'rotate(180deg)' : 'none',
                      transition: 'transform 200ms',
                    }}
                  />
                }
              >
                {showExcluded ? 'Hide' : 'Show'} courses not eligible ({data.excluded.length})
              </Button>
              <Collapse in={showExcluded} unmountOnExit>
                <Box sx={{ mt: 1.5 }}>
                  <DataTable columns={excludedColumns} rows={data.excluded} pageSize={10} />
                </Box>
              </Collapse>
            </Box>
          )}
        </>
      )}
    </Box>
  );
}
