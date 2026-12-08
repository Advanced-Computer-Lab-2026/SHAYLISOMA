import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Pagination from '@mui/material/Pagination';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { Panel } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { tones } from '../../../theme/tokens';
import { demandAnalyticsApi } from '../api';

const priorityTone = { High: tones.red, Medium: tones.orange, Low: tones.gray };
const pageSize = 8;

export default function DemandRecommendations({ filters, onSelect }) {
  const [page, setPage] = useState(1);
  const { data, loading, error, reload } = useFetch(
    () => demandAnalyticsApi.recommendations(filters),
    [filters],
  );
  if (loading) return <LoadingState variant="table" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  const items = data ?? [];
  const pages = Math.ceil(items.length / pageSize);
  const current = Math.min(page, pages || 1);
  return (
    <Panel>
      <Typography component="h2" variant="h5">
        Priorities and recommendations
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5, mb: 1.5 }}>
        Review capacity against verified needs, teaching-time preferences, and future accepted
        plans.
      </Typography>
      {!items.length && <EmptyState title="No recommendations match these filters" />}
      {items.slice((current - 1) * pageSize, current * pageSize).map((item) => (
        <Box
          key={`${item.kind}:${item.offering ?? item.term?._id}:${item.course?._id}:${item.component}`}
          sx={{
            borderTop: rowRule,
            py: 1.25,
            display: 'flex',
            gap: 1,
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
          }}
        >
          <Box sx={{ minWidth: 0, flex: '1 1 320px' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5 }}>
              <Chip
                size="small"
                label={item.priority}
                sx={{
                  bgcolor: priorityTone[item.priority].bg,
                  color: priorityTone[item.priority].fg,
                }}
              />
              <Typography variant="h6">{item.title}</Typography>
            </Box>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {item.course
                ? `${item.course.code} · ${item.course.name} · ${labelFor(item.component)}`
                : `${labelFor(item.day)} · ${item.startTime}–${item.endTime}`}
              {item.term ? ` · ${labelFor(item.term.season)} ${item.term.academicYear}` : ''}
            </Typography>
            <Typography variant="body2" sx={{ my: 0.25 }}>
              {item.evidence}
              {item.additionalSeats ? ` · ${item.additionalSeats} additional seats needed` : ''}
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {item.action}
            </Typography>
          </Box>
          {item.offering && (
            <Button size="small" onClick={() => onSelect({ ...item, suggestion: item })}>
              Preview capacity
            </Button>
          )}
        </Box>
      ))}
      {pages > 1 && (
        <Pagination
          aria-label="Recommendation pages"
          count={pages}
          page={current}
          onChange={(_event, value) => setPage(value)}
        />
      )}
    </Panel>
  );
}
