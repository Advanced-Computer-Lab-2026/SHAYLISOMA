import { labelFor } from '../../../constants/labels';
import { useEffect, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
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
import { useFittedRows } from '../useFittedRows';
import { formatMetric, matchesCourse, modes, rankOfferings } from '../demandMetrics';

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
  ['highDemand', 'High-demand offerings', 'Offerings with demand pressure above 100%.'],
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
  const [forecastTerm, setForecastTerm] = useState('');
  const [view, setView] = useState('overview');
  const [refresh, setRefresh] = useState(0);
  const [page, setPage] = useState(1);
  // Reserve room for the 44px metric button and the table cell padding and divider.
  const [pageSize, measureTable] = useFittedRows(67, 38);
  const [summaryOpen, setSummaryOpen] = useState(false);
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
  const forecastFilters = useMemo(
    () => ({ major: filters.major, semester: filters.semester, component: filters.component }),
    [filters.major, filters.semester, filters.component],
  );
  const hasCohort = Boolean(filters.major || filters.semester);
  const analyticsKey = JSON.stringify([advancedFilters, refresh]);
  const query = search.trim().toLowerCase();
  const matchingRows = (data?.rows ?? []).filter(({ course }) => matchesCourse(course, query));
  const rows = rankOfferings(matchingRows, mode);
  const pageCount = Math.ceil(rows.length / pageSize);
  const currentPage = Math.min(page, pageCount || 1);

  function changeFilters(next) {
    setFilters(next);
    setPage(1);
  }

  const summary = data?.summary && data.term && view !== 'forecast' && (
    <Box>
      <Typography component="h2" variant="h6" sx={{ mb: 0.5 }}>
        {labelFor(data.term.season)} {data.term.academicYear} totals
      </Typography>
      <Typography variant="caption" sx={{ display: 'block', mb: 1, color: 'text.secondary' }}>
        {hasCohort
          ? 'Seat totals cover all students. Recorded unmet demand is for the selected cohort.'
          : 'Across all matching offerings before course search.'}
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'repeat(2, 1fr)',
            md: 'repeat(6, minmax(0, 1fr))',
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
                {key === 'occupancy' && hasCohort ? 'Seat utilization (all students)' : label}
              </Typography>
              <Typography variant="h5" sx={{ mt: 0.25, fontVariantNumeric: 'tabular-nums' }}>
                {formatMetric(data.summary[key], key)}
              </Typography>
            </Panel>
          </Tooltip>
        ))}
      </Box>
    </Box>
  );
  return (
    <Box
      sx={{
        '& > div': { height: { xs: 'calc(100dvh - 112px)', md: undefined } },
        '& .table-fill': { flex: '1 1 0' },
      }}
    >
      <PageLayout
        title="Demand Analytics"
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Demand Analytics' }]}
        showSearch={false}
      >
        {error && <ErrorState error={error} onRetry={reload} />}
        <DemandToolbar
          filters={filters}
          terms={data?.terms ?? []}
          showTerm={view !== 'forecast'}
          onFilter={changeFilters}
          showSearch
          search={search}
          onSearch={(value) => {
            setSearch(value);
            setPage(1);
          }}
          resultCount={view === 'overview' && data && !loading && !error ? rows.length : undefined}
        />
        {loading && <LoadingState variant="table" />}
        {data && !loading && !error && (
          <Box
            className="table-fill"
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 1.5,
              '& > :not(section)': { flexShrink: 0 },
            }}
          >
            {summary && (
              <>
                <Box sx={{ display: { xs: 'none', md: 'block' } }}>{summary}</Box>
                <Button
                  onClick={() => setSummaryOpen(true)}
                  size="small"
                  sx={{ display: { xs: 'inline-flex', md: 'none' }, alignSelf: 'flex-start' }}
                >
                  Term totals
                </Button>
              </>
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
                onSelect={setSelected}
              />
            )}
            {data.term && view === 'teaching' && (
              <TeachingTimes key={analyticsKey} filters={advancedFilters} query={query} />
            )}
            {view === 'forecast' && (
              <DemandForecast
                filters={forecastFilters}
                query={query}
                term={forecastTerm}
                onTermChange={setForecastTerm}
                refresh={refresh}
              />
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
              <Panel sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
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
                  <Typography component="h2" variant="h5">
                    Course demand heatmap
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
                {mode !== 'occupancy' && data.coverage !== 'recorded-attempts' && (
                  <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>
                    Recorded demand is available for the current term only.
                  </Typography>
                )}
                {rows.length ? (
                  <CourseDemandMatrix
                    tableRef={measureTable}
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
                <Box sx={{ mt: 1, minHeight: rows.length > 1 ? 32 : 0, flexShrink: 0 }}>
                  {pageCount > 1 && (
                    <Pagination
                      aria-label="Course demand pages"
                      count={pageCount}
                      page={currentPage}
                      onChange={(_event, value) => setPage(value)}
                    />
                  )}
                </Box>
              </Panel>
            )}
          </Box>
        )}
        {summaryOpen && summary && (
          <Dialog open onClose={() => setSummaryOpen(false)} aria-label="Term totals">
            <DialogContent>{summary}</DialogContent>
            <DialogActions>
              <Button onClick={() => setSummaryOpen(false)}>Close</Button>
            </DialogActions>
          </Dialog>
        )}
        {selected && (
          <DemandComponentDialog
            {...selected}
            cohort={selected.cohort ?? { major: filters.major, semester: filters.semester }}
            onClose={() => setSelected(null)}
          />
        )}
      </PageLayout>
    </Box>
  );
}
