import { Link } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Pagination from '@mui/material/Pagination';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../components/common/EmptyState';
import { NameCode, Panel } from '../../../components/layout/surfaces';
import StatusChip from '../../../components/common/StatusChip';
import { formatDate } from '../../../utils/format';

const secondary = { color: 'text.secondary' };

export function ExitDecisionMessage({ status }) {
  if (status === 'PENDING') return 'Awaiting Coordinator response.';
  if (status === 'APPROVED') return 'The Coordinator approved the request to take an exit exam.';
  if (status === 'REJECTED') return 'The Coordinator rejected the request.';
  return 'Decision status unavailable.';
}

// REQ-115: student request list, with server pagination and read-only links.
export default function StudentExitExamTable({ rows, meta, page, onPageChange }) {
  return (
    <Panel aria-label="My exit-exam requests">
      {rows.length ? (
        <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
          {rows.map((request) => (
            <Box
              component="li"
              key={request._id}
              sx={{
                display: 'grid',
                alignItems: 'start',
                gap: 1,
                py: 1.5,
                overflowWrap: 'anywhere',
                gridTemplateColumns: {
                  xs: 'minmax(0, 1fr) auto',
                  md: 'minmax(0, 1.3fr) minmax(0, 2fr) auto',
                },
                '& + &': { borderTop: 1, borderColor: 'divider' },
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <NameCode
                  name={request.course?.name ?? 'Course unavailable'}
                  code={request.course?.code}
                />
                {request.createdAt && (
                  <Typography variant="body2" sx={secondary}>
                    Submitted {formatDate(request.createdAt)}
                  </Typography>
                )}
              </Box>
              <Box
                sx={{
                  minWidth: 0,
                  gridColumn: { xs: '1 / -1', md: 'auto' },
                  gridRow: { xs: 2, md: 'auto' },
                }}
              >
                <StatusChip status={request.status} size="small" />
                <Typography variant="body2" sx={{ ...secondary, mt: 0.5 }}>
                  <ExitDecisionMessage status={request.status} />
                </Typography>
                {request.responseNote && (
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', mt: 0.5 }}>
                    {request.responseNote}
                  </Typography>
                )}
              </Box>
              <Button
                component={Link}
                to={'/my-exit-exams/' + request._id}
                variant="outlined"
                size="small"
                aria-label={
                  'View request for ' + (request.course?.code ?? request.course?.name ?? 'course')
                }
                sx={{
                  gridColumn: { xs: 2, md: 'auto' },
                  gridRow: { xs: 1, md: 'auto' },
                  justifySelf: 'end',
                }}
              >
                View request
              </Button>
            </Box>
          ))}
        </Box>
      ) : (
        <EmptyState
          title="No exit-exam requests"
          description="Requests appear here when an Advisor submits one for you."
        />
      )}
      {meta?.total > meta?.limit && (
        <Pagination
          aria-label="Exit-exam request pages"
          page={page}
          count={Math.ceil(meta.total / meta.limit)}
          onChange={(_, value) => onPageChange(value)}
        />
      )}
    </Panel>
  );
}
