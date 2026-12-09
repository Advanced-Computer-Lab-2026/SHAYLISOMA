import { useEffect, useMemo, useState } from 'react';
import InsightsRounded from '@mui/icons-material/InsightsRounded';
import Box from '@mui/material/Box';
import Pagination from '@mui/material/Pagination';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { Panel, PillTabs } from '../../../components/layout/surfaces';
import { useFetch } from '../../../hooks/useFetch';
import { demandAnalyticsApi } from '../api';
import CourseDemandMatrix from '../components/CourseDemandMatrix';
import DemandComponentDialog from '../components/DemandComponentDialog';
import TeachingTimes from '../components/TeachingTimes';
import DemandRecommendations from '../components/DemandRecommendations';
import DemandForecast from '../components/DemandForecast';
import DemandReport from '../components/DemandReport';
import DemandToolbar from '../components/DemandToolbar';
import { formatMetric, matchesCourse, modes, rankOfferings } from '../demandMetrics';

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
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState('pressure');
  const [view, setView] = useState('overview');
  const [refresh, setRefresh] = useState(0);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const { data, loading, error, reload } = useFetch(
    () => demandAnalyticsApi.dashboard(filters),
    [filters],
  );
  useEffect(() => {
    function refreshOnReturn() {
      if (document.visibilityState === 'visible') {
        setRefresh((value) => value + 1);
        reload();
      }
    }

    document.addEventListener('visibilitychange', refreshOnReturn);
    return () => document.removeEventListener('visibilitychange', refreshOnReturn);
  }, [reload]);

  const advancedFilters = useMemo(
    () => ({ ...filters, term: data?.term?._id }),
    [filters, data?.term?._id],
  );
  const analyticsKey = JSON.stringify([advancedFilters, refresh]);
  const query = search.trim().toLowerCase();
  const matchingRows = (data?.rows ?? []).filter(({ course }) => matchesCourse(course, query));
  const rows = rankOfferings(matchingRows, mode);
  const pageCount = Math.ceil(rows.length / pageSize);
  const currentPage = Math.min(page, pageCount || 1);
  const fillHeatmap = view === 'overview' && rows.length >= 6;

  function changeFilters(next) {
    setFilters(next);
    setPage(1);
  }

  return (
    <PageLayout
      title="Demand Analytics"
      subtitle="Course Demand & Capacity Intelligence"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Demand Analytics' }]}
      showSearch={false}
    >
      {error && <ErrorState error={error} onRetry={reload} />}
      <DemandToolbar
        filters={filters}
        terms={data?.terms ?? []}
        onFilter={changeFilters}
        showSearch
        search={search}
        onSearch={(value) => {
          setSearch(value);
          setPage(1);
        }}
        resultCount={data && !loading && !error ? rows.length : undefined}
      />
      {loading && <LoadingState variant="table" />}
      {data && !loading && !error && (
        <Box
          className={view !== 'overview' ? 'table-fill' : undefined}
          sx={{
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
            '& > .demand-results': {
              display: 'flex',
              flexDirection: 'column',
              flex: { md: '1 1 0' },
              minHeight: { md: 240 },
              '& > :not(.demand-scroll)': { flexShrink: 0 },
              '& > .demand-scroll': {
                minHeight: 0,
                overflow: 'auto',
                flex: { md: '1 1 0' },
                maxHeight: { xs: '50dvh', md: 'none' },
              },
            },
          }}
        >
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
                  <Panel sx={{ px: 1.5, py: 1 }} tabIndex={0}>
                    <Typography
                      variant="caption"
                      sx={{ display: 'block', color: 'text.secondary', lineHeight: 1.3 }}
                    >
                      {label}
                    </Typography>
                    <Typography variant="h5" sx={{ mt: 0.25, fontVariantNumeric: 'tabular-nums' }}>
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
              term={data.term}
              query={query}
              matchingOfferings={matchingRows}
              onSelect={setSelected}
            />
          )}
          {data.term && view === 'teaching' && (
            <TeachingTimes key={analyticsKey} filters={advancedFilters} query={query} />
          )}
          {view === 'forecast' && (
            <DemandForecast key={analyticsKey} filters={advancedFilters} query={query} />
          )}
          {data.term && view === 'report' && (
            <DemandReport
              key={analyticsKey}
              filters={advancedFilters}
              search={search.trim()}
              onSelect={setSelected}
            />
          )}
          {view === 'overview' && (
            <Panel
              className={fillHeatmap ? 'table-fill' : undefined}
              sx={{
                display: 'flex',
                flexDirection: 'column',
                ...(fillHeatmap && { flex: { md: '1 1 0' }, minHeight: { md: 240 } }),
                '& > :not(.course-matrix-scroll)': { flexShrink: 0 },
              }}
            >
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
                  key={currentPage}
                  fill={fillHeatmap}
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
