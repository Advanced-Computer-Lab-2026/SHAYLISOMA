import { useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import AddRounded from '@mui/icons-material/AddRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import FilterBar from '../../../components/common/FilterBar';
import DenseTable from '../../../components/layout/DenseTable';
import PageLayout from '../../../components/layout/PageLayout';
import { BarSlot, NameCode, Panel, PanelBar, PillTabs } from '../../../components/layout/surfaces';
import { COURSE_TYPES, MAJORS } from '../../../constants/enums';
import { labelFor, optionsFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { monoFamily } from '../../../theme/tokens';
import { coursesApi } from '../api';
import CourseImportDialog from '../components/CourseImportDialog';
import SessionPills from '../components/SessionPills';
import { SelectedCourse, ThisTerm } from '../components/CourseGlance';

const mono = { fontFamily: monoFamily, fontSize: 13 };

const columns = [
  {
    field: 'name',
    headerName: 'Course',
    wrap: true,
    minWidth: 200,
    render: (course) => <NameCode name={course.name} code={course.code} />,
  },
  { field: 'type', headerName: 'Type', render: (course) => labelFor(course.type) },
  {
    field: 'creditHours',
    headerName: 'Hours',
    numeric: true,
    align: 'right',
    sortable: true,
    render: (course) => <b>{course.creditHours}</b>,
  },
  {
    field: 'sessions',
    headerName: 'Sessions a week',
    render: (course) => <SessionPills course={course} />,
  },
  {
    field: 'majors',
    headerName: 'Majors',
    wrap: true,
    render: (course) => course.majors.map(labelFor).join(', ') || '—',
  },
  {
    field: 'recommendedSemester',
    headerName: 'Sem',
    numeric: true,
    align: 'right',
    sortable: true,
  },
  {
    field: 'prerequisites',
    headerName: 'Needs first',
    wrap: true,
    render: (course) =>
      course.prerequisites?.length ? (
        <Box component="span" sx={mono}>
          {course.prerequisites.join(', ')}
        </Box>
      ) : (
        <Box component="span" sx={{ color: 'text.secondary' }}>
          —
        </Box>
      ),
  },
  {
    field: 'offeringSeasons',
    headerName: 'Offered',
    wrap: true,
    render: (course) => course.offeringSeasons.map(labelFor).join(', ') || '—',
  },
];

const semesterOptions = Array.from({ length: 10 }, (_, i) => ({
  value: String(i + 1),
  label: `Semester ${i + 1}`,
}));

// REQ-19
// REQ-128
// A centred search, then type tabs and the table on the left; the selected course is the black
// card on the right with this term's offering under it.
export default function CourseCatalogPage() {
  const navigate = useNavigate();
  const [isImporting, setIsImporting] = useState(false);
  const [filters, setFilters] = useState({ search: '', type: '', major: '', semester: '' });
  const [selectedId, setSelectedId] = useState(null);
  // The catalogue is small (about a hundred courses): load it whole, so the type tabs count and
  // filter the whole catalogue, not one page of it
  const { data, loading, error, reload } = useFetch(
    () => coursesApi.listAll(filters.search),
    [filters.search],
  );
  const { data: everyCourse } = useFetch(() => coursesApi.listAll(), []);

  const courses = useMemo(() => data ?? [], [data]);
  const byFilters = courses.filter(
    (course) =>
      (!filters.major || course.majors.includes(filters.major)) &&
      (!filters.semester || String(course.recommendedSemester) === filters.semester),
  );
  const rows = byFilters.filter((course) => !filters.type || course.type === filters.type);
  const selected = rows.find((course) => course._id === selectedId) ?? rows[0];
  const typeTabs = [{ value: '', label: 'All' }, ...optionsFor(COURSE_TYPES)].map((tab) => ({
    ...tab,
    count: byFilters.filter((course) => !tab.value || course.type === tab.value).length,
  }));

  return (
    <PageLayout
      title="Course catalogue"
      subtitle="Select a course to see it at a glance; open it for its full details."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Course catalogue' }]}
      showSearch={false}
      actions={
        <>
          <Button variant="outlined" onClick={() => setIsImporting(true)}>
            Import CSV
          </Button>
          <Button
            component={RouterLink}
            to="/courses/new"
            variant="contained"
            startIcon={<AddRounded />}
          >
            Create course
          </Button>
        </>
      }
    >
      {isImporting && (
        <CourseImportDialog
          onClose={() => setIsImporting(false)}
          onImported={() => {
            setIsImporting(false);
            reload();
          }}
        />
      )}
      <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
        <BarSlot sx={{ width: '100%', maxWidth: 520, '& .MuiInputBase-root': { width: '100%' } }}>
          <FilterBar
            values={{ search: filters.search }}
            onChange={(next) => setFilters({ ...filters, search: next.search })}
            searchPlaceholder="Search courses by code or name"
          />
        </BarSlot>
      </Box>
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          alignItems: 'start',
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 340px' },
        }}
      >
        <Panel flush aria-label="Courses">
          <PanelBar
            end={
              <BarSlot>
                <FilterBar
                  values={filters}
                  onChange={(next) =>
                    setFilters({
                      ...filters,
                      major: next.major,
                      semester: next.semester,
                      type: next.type,
                    })
                  }
                  showSearch={false}
                  actionFilterNames={['type']}
                  filters={[
                    { name: 'major', label: 'Major', options: optionsFor(MAJORS), minWidth: 110 },
                    {
                      name: 'semester',
                      label: 'Semester',
                      options: semesterOptions,
                      minWidth: 130,
                    },
                  ]}
                />
              </BarSlot>
            }
          >
            <PillTabs
              label="Course type"
              value={filters.type}
              onChange={(type) => setFilters({ ...filters, type })}
              items={typeTabs}
            />
          </PanelBar>
          <DenseTable
            key={`${filters.search}|${filters.type}|${filters.major}|${filters.semester}`}
            columns={columns}
            rows={rows}
            loading={loading}
            error={error}
            onRetry={reload}
            selectedId={selected?._id}
            onRowClick={(course) => setSelectedId(course._id)}
            emptyTitle={
              filters.search || filters.type || filters.major || filters.semester
                ? 'No courses match your filters'
                : 'No courses yet'
            }
            emptyDescription={
              filters.search || filters.type || filters.major || filters.semester
                ? 'Try a different code or name, or clear the filters.'
                : 'Create the first course to start the catalogue.'
            }
          />
        </Panel>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
          {selected ? (
            <>
              <SelectedCourse
                course={selected}
                catalogue={everyCourse ?? courses}
                onOpen={() => navigate(`/courses/${selected._id}`)}
              />
              <ThisTerm key={selected._id} course={selected} />
            </>
          ) : (
            <Panel>
              <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                {loading ? 'Loading the catalogue…' : 'Select a course to see it here.'}
              </Typography>
            </Panel>
          )}
        </Box>
      </Box>
    </PageLayout>
  );
}
