import { useMemo, useState } from 'react';
import InsightsRounded from '@mui/icons-material/InsightsRounded';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Pagination from '@mui/material/Pagination';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { Panel, PillTabs } from '../../../components/layout/surfaces';
import { MAJORS, SLOT_TYPES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { demandAnalyticsApi } from '../api';
import CourseDemandMatrix from '../components/CourseDemandMatrix';
import DemandComponentDialog from '../components/DemandComponentDialog';
import TeachingTimes from '../components/TeachingTimes';
import DemandRecommendations from '../components/DemandRecommendations';
import DemandForecast from '../components/DemandForecast';
import DemandReport from '../components/DemandReport';
import { formatMetric, modes, rankOfferings } from '../demandMetrics';

const pageSize = 15;
const views = [
  { value: 'overview', label: 'Course heatmap' },
  { value: 'recommendations', label: 'Recommendations' },
  { value: 'teaching', label: 'Teaching times' },
  { value: 'forecast', label: 'Forecast' },
  { value: 'report', label: 'Detailed report' },
];
const kpis = [
  ['offerings', 'Offerings monitored', 'Course offerings matching the selected filters.'],
  [
    'uniqueStudents',
    'Students with recorded unmet demand',
    'Unique students with an active verified capacity block.',
  ],
  [
    'shortageCourses',
    'Offerings with shortages',
    'Offerings with at least one component short on seats.',
  ],
  [
    'occupancy',
    'Seat utilization',
    'Reserved seats divided by capacity across the displayed components.',
  ],
  [
    'highDemand',
    'High-demand offerings',
    'Offerings with recorded unmet demand and at least 90% pressure or a seat shortage.',
  ],
  [
    'requestedSeats',
    'Additional seats needed',
    'Sum of shortages across the displayed course components.',
  ],
];

export default function DemandAnalyticsPage() {
  const [filters, setFilters] = useState({});
  const [mode, setMode] = useState('pressure');
  const [view, setView] = useState('overview');
  const [refresh, setRefresh] = useState(0);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const { data, loading, error, reload } = useFetch(
    () => demandAnalyticsApi.dashboard(filters),
    [filters],
  );
  const advancedFilters = useMemo(
    () => ({ ...filters, term: data?.term?._id }),
    [filters, data?.term?._id],
  );
  const analyticsKey = JSON.stringify([advancedFilters, refresh]);
  const rows = rankOfferings(data?.rows ?? [], mode);
  const pageCount = Math.ceil(rows.length / pageSize);
  const currentPage = Math.min(page, pageCount || 1);
  const fields = [
    [
      'term',
      'Academic term',
      (data?.terms ?? []).map((term) => ({
        value: term._id,
        label: `${labelFor(term.season)} ${term.academicYear}`,
      })),
    ],
    ['major', 'Major', Object.values(MAJORS).map((value) => ({ value, label: labelFor(value) }))],
    [
      'semester',
      'Semester',
      Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: `Semester ${i + 1}` })),
    ],
    [
      'course',
      'Course',
      (data?.courses ?? []).map((course) => ({
        value: course._id,
        label: `${course.code} · ${course.name}`,
      })),
    ],
    [
      'component',
      'Component',
      Object.values(SLOT_TYPES).map((value) => ({ value, label: labelFor(value) })),
    ],
  ];

  function changeFilter(key, value) {
    const next = { ...filters };
    if (value) next[key] = value;
    else delete next[key];
    if (key === 'term') delete next.course;
    setFilters(next);
    setPage(1);
  }

  return (
    <PageLayout
      title="Demand Analytics"
      subtitle="Course Demand & Capacity Intelligence"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Demand Analytics' }]}
      showSearch={false}
      actions={
        <Button
          startIcon={<RefreshRounded />}
          onClick={() => {
            reload();
            setRefresh((value) => value + 1);
          }}
          disabled={loading}
        >
          Refresh data
        </Button>
      }
    >
      {error && <ErrorState error={error} onRetry={reload} />}
      {data && (
        <Panel sx={{ display: 'grid', gap: 1.25 }}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: '1fr',
                sm: 'repeat(2, minmax(0, 1fr))',
                lg: 'repeat(5, minmax(0, 1fr))',
              },
              gap: 1,
            }}
          >
            {fields.map(([key, label, options]) => (
              <TextField
                key={key}
                select
                fullWidth
                size="small"
                label={label}
                value={filters[key] ?? (key === 'term' ? (data.term?._id ?? '') : '')}
                onChange={(event) => changeFilter(key, event.target.value)}
                disabled={loading || !options.length}
                slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
              >
                {key !== 'term' && <MenuItem value="">All</MenuItem>}
                {options.map(({ value, label: text }) => (
                  <MenuItem key={value} value={value}>
                    {text}
                  </MenuItem>
                ))}
              </TextField>
            ))}
          </Box>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            Major and semester filter eligible offerings and recorded demand. Seat totals show the
            full offering capacity and reservations.
          </Typography>
        </Panel>
      )}
      {loading && <LoadingState variant="table" />}
      {data && !loading && !error && (
        <Box sx={{ display: 'grid', gap: 1.5 }}>
          {data.summary && (
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: 'repeat(2, 1fr)',
                  md: 'repeat(3, 1fr)',
                  xl: 'repeat(6, 1fr)',
                },
                gap: 1,
              }}
            >
              {kpis.map(([key, label, description]) => (
                <Tooltip key={key} title={description}>
                  <Panel sx={{ p: 1.5 }} tabIndex={0}>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      {label}
                    </Typography>
                    <Typography variant="h5" sx={{ mt: 0.5, fontVariantNumeric: 'tabular-nums' }}>
                      {formatMetric(data.summary[key], key)}
                    </Typography>
                  </Panel>
                </Tooltip>
              ))}
            </Box>
          )}
          <PillTabs
            label="Demand Analytics sections"
            items={views}
            value={view}
            onChange={setView}
          />
          {data.term && view === 'recommendations' && (
            <DemandRecommendations
              key={analyticsKey}
              filters={advancedFilters}
              onSelect={setSelected}
            />
          )}
          {data.term && view === 'teaching' && (
            <TeachingTimes key={analyticsKey} filters={advancedFilters} />
          )}
          {view === 'forecast' && <DemandForecast key={analyticsKey} filters={advancedFilters} />}
          {data.term && view === 'report' && (
            <DemandReport key={analyticsKey} filters={advancedFilters} onSelect={setSelected} />
          )}
          {view === 'overview' && (
            <Panel>
              <Box
                sx={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 1,
                  mb: 1,
                }}
              >
                <Typography
                  component="h2"
                  variant="h5"
                  sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
                >
                  <InsightsRounded fontSize="small" /> Course demand heatmap
                </Typography>
                <PillTabs
                  label="Heatmap measure"
                  items={modes}
                  value={mode}
                  onChange={(value) => {
                    setMode(value);
                    setPage(1);
                  }}
                />
              </Box>
              <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.25 }}>
                {data.coverage === 'recorded-attempts'
                  ? 'Demand reflects active recorded capacity blocks. Zero means no active blocks were recorded.'
                  : 'Active demand is available for the current term. This view can still show seat reservations.'}
              </Typography>
              {rows.length ? (
                <CourseDemandMatrix
                  rows={rows.slice((currentPage - 1) * pageSize, currentPage * pageSize)}
                  mode={mode}
                  component={filters.component}
                  onSelect={(row, component) =>
                    setSelected({ offering: row._id, course: row.course, component })
                  }
                />
              ) : (
                <EmptyState title="No offerings match these filters" />
              )}
              {pageCount > 1 && (
                <Pagination
                  aria-label="Course demand pages"
                  count={pageCount}
                  page={currentPage}
                  onChange={(_event, value) => setPage(value)}
                  sx={{ mt: 1 }}
                />
              )}
            </Panel>
          )}
        </Box>
      )}
      {selected && (
        <DemandComponentDialog
          {...selected}
          cohort={{ major: filters.major, semester: filters.semester }}
          onClose={() => setSelected(null)}
        />
      )}
    </PageLayout>
  );
}
