import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import { Pager } from '../../../components/layout/DenseTable';
import { Panel } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { palette, radius, tones } from '../../../theme/tokens';

export function SlotChangeQueueLayout({ children }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(250px, 2fr) minmax(0, 5fr)' },
        alignItems: 'start',
      }}
    >
      {children}
    </Box>
  );
}

// Each role provides its own authorized results and the text appropriate to its queue.
export default function SlotChangeRequestQueue({
  rows,
  total,
  page,
  pages,
  loading,
  error,
  reload,
  emptyTitle,
  emptyAction,
  compact,
  selectedId,
  onSelect,
  onPageChange,
  detailsPath,
  summarize,
}) {
  return (
    <Panel flush aria-label="Slot-change requests" sx={{ minWidth: 0 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: 2,
          py: 1.5,
          borderBottom: rowRule,
        }}
      >
        <Typography component="h2" variant="h6">
          Requests
        </Typography>
        {!loading && !error && (
          <Typography
            component="span"
            variant="caption"
            aria-label={`${total} total requests`}
            sx={{
              px: 1,
              borderRadius: `${radius.pill}px`,
              bgcolor: tones.neutral.bg,
              fontWeight: 600,
            }}
          >
            {total.toLocaleString('en-US')}
          </Typography>
        )}
      </Box>
      {error ? (
        <ErrorState error={error} onRetry={reload} sx={{ m: 2 }} />
      ) : loading ? (
        <Box sx={{ p: 2 }}>
          <LoadingState variant="details" rows={5} />
        </Box>
      ) : !rows.length ? (
        <EmptyState
          title={page > pages ? 'This page has no results' : emptyTitle}
          action={
            page > pages ? (
              <Button onClick={() => onPageChange(pages)}>Go to last page</Button>
            ) : (
              emptyAction
            )
          }
          sx={{ py: 4 }}
        />
      ) : (
        <Box
          role="list"
          sx={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 0.5,
            p: 1,
          }}
        >
          {rows.map((row) => {
            const active = !compact && row._id === selectedId;
            const { badge, title, subtitle, caption } = summarize(row);
            return (
              <Box key={row._id} role="listitem" sx={{ '& + &': { borderTop: rowRule, pt: 0.5 } }}>
                <ButtonBase
                  {...(compact
                    ? { component: RouterLink, to: detailsPath(row._id) }
                    : { onClick: () => onSelect(row._id), 'aria-pressed': active })}
                  sx={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 0.5,
                    textAlign: 'left',
                    font: 'inherit',
                    p: 1,
                    borderRadius: `${radius.tile}px`,
                    border: '1px solid transparent',
                    borderColor: active ? 'accent.300' : 'transparent',
                    bgcolor: active ? 'accent.50' : 'transparent',
                    '&:hover': { bgcolor: active ? 'accent.50' : 'action.hover' },
                    '&.Mui-focusVisible': {
                      outline: `2px solid ${palette.accent[600]}`,
                      outlineOffset: 2,
                    },
                  }}
                >
                  <Box
                    aria-hidden
                    sx={{
                      width: 34,
                      height: 34,
                      flexShrink: 0,
                      borderRadius: '50%',
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: 12,
                      fontWeight: 600,
                      bgcolor: 'ember.100',
                      color: 'ember.700',
                    }}
                  >
                    {badge}
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0, ml: 0.5 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                      {title}
                    </Typography>
                    <Typography
                      variant="body2"
                      sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}
                    >
                      {subtitle}
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
                      {caption}
                    </Typography>
                  </Box>
                  <StatusChip status={row.status} size="small" sx={{ flexShrink: 0 }} />
                  <ChevronRightRounded
                    fontSize="small"
                    sx={{ flexShrink: 0, color: 'text.secondary' }}
                  />
                </ButtonBase>
              </Box>
            );
          })}
        </Box>
      )}

      {!error && !loading && rows.length > 0 && pages > 1 && (
        <Box
          sx={{
            mt: 'auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 1.5,
            flexWrap: 'wrap',
            px: 2,
            py: 1,
            borderTop: rowRule,
            fontSize: 14,
            color: 'text.secondary',
          }}
        >
          <Pager page={page} pages={pages} onChange={onPageChange} />
        </Box>
      )}
    </Panel>
  );
}
