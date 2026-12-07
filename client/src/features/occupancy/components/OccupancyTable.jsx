import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { SLOT_TYPES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { radius } from '../../../theme/tokens';
import UnmetDemandHeading from '../../courseDemand/components/UnmetDemandHeading';
import { formatUnmetDemand } from '../../courseDemand/formatUnmetDemand';

const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 2 });
const count = new Intl.NumberFormat();
const categories = [
  { type: SLOT_TYPES.LECTURE, label: 'Lectures' },
  { type: SLOT_TYPES.TUTORIAL, label: 'Tutorials' },
  { type: SLOT_TYPES.LAB, label: 'Labs' },
];

function formatOccupancy(value) {
  return value === null ? 'N/A' : percent.format(value / 100);
}

function OccupancyCells({ row }) {
  const value = row.occupancyPercentage;
  return (
    <>
      <TableCell align="right">{row.assignedCount}</TableCell>
      <TableCell align="right">{row.capacity}</TableCell>
      <TableCell>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) auto',
            alignItems: 'center',
            gap: 1,
          }}
        >
          {value === null ? (
            <span />
          ) : (
            <LinearProgress
              aria-hidden="true"
              variant="determinate"
              value={Math.min(100, Math.max(0, value))}
              sx={{
                height: 4,
                borderRadius: radius.pill + 'px',
                bgcolor: 'action.selected',
                '& .MuiLinearProgress-bar': {
                  bgcolor: 'accent.500',
                  borderRadius: 'inherit',
                },
              }}
            />
          )}
          <Typography
            component="span"
            variant="body2"
            sx={{ minWidth: '6ch', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}
          >
            {formatOccupancy(value)}
          </Typography>
        </Box>
      </TableCell>
    </>
  );
}

function StudyGroups({ groups }) {
  return categories.map(({ type, label }) => {
    const ordered = groups
      .filter((group) => group.type === type)
      .sort((a, b) => a.groupNumber - b.groupNumber);
    if (!ordered.length) return null;
    const assigned = ordered.reduce((sum, group) => sum + group.assignedCount, 0);
    const capacity = ordered.reduce((sum, group) => sum + group.capacity, 0);

    return (
      <Box component="section" key={type}>
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            gap: 1,
            mb: 1,
          }}
        >
          <Typography
            component="h2"
            variant="body2"
            sx={{ textTransform: 'uppercase', fontWeight: 600 }}
          >
            {label}
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'right' }}>
            {count.format(assigned)} / {count.format(capacity)} seats
          </Typography>
        </Box>
        <Box
          component="ul"
          aria-label={label}
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'repeat(2, minmax(0, 1fr))',
              sm: 'repeat(3, minmax(0, 1fr))',
            },
            columnGap: 2,
            rowGap: 1.25,
            listStyle: 'none',
            m: 0,
            p: 0,
          }}
        >
          {ordered.map((group) => (
            <Box component="li" key={group._id}>
              <Typography
                component="span"
                variant="body2"
                sx={{ display: 'block', fontWeight: 600 }}
              >
                {labelFor(type)} {group.groupNumber}
              </Typography>
              <Box
                sx={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'baseline',
                  columnGap: 1,
                  mt: 0.25,
                }}
              >
                <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>
                  {count.format(group.assignedCount)}/{count.format(group.capacity)}
                </Typography>
                <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>
                  {formatOccupancy(group.occupancyPercentage)}
                </Typography>
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
    );
  });
}

export default function OccupancyTable({
  offerings,
  expanded,
  onToggle,
  demandByOffering,
  demandLoading,
  demandError,
}) {
  return (
    <TableContainer
      role="region"
      aria-label="Scrollable occupancy table"
      tabIndex={0}
      sx={{ maxHeight: 'min(648px, calc(74dvh - 12px))', overflow: 'auto' }}
    >
      <Table
        size="small"
        stickyHeader
        aria-label="Course offering and study group occupancy"
        sx={{
          minWidth: 360,
          '& .MuiTableCell-root': { px: { xs: 1, sm: 1.75 }, borderBottom: 0 },
          '& .MuiTableHead-root .MuiTableCell-root': { color: 'text.secondary' },
          '& .MuiTableHead-root, & .MuiTableBody-root': { borderTop: rowRule },
        }}
      >
        <TableHead>
          <TableRow>
            <TableCell>Course offering</TableCell>
            <TableCell align="right" sx={{ width: { sm: '12%' } }}>
              Assigned
            </TableCell>
            <TableCell align="right" sx={{ width: { sm: '12%' } }}>
              Capacity
            </TableCell>
            <TableCell sx={{ width: { sm: '27%' } }}>Occupancy</TableCell>
            <TableCell align="right" sx={{ width: { sm: '13%' } }}>
              <UnmetDemandHeading />
            </TableCell>
          </TableRow>
        </TableHead>
        {offerings.map((offering) => {
          const { _id, course, term, groups } = offering;
          const isExpanded = expanded.has(_id);
          const code = course?.code ?? 'Course unavailable';
          const demand = demandError ? undefined : demandByOffering.get(_id);
          return (
            <TableBody
              key={_id}
              sx={
                isExpanded ? { '& tr:last-child > td, & tr:last-child > th': { pb: 1 } } : undefined
              }
            >
              <TableRow sx={{ '& .MuiTableCell-root': { py: 0.875 } }}>
                <TableCell component="th" scope="row">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    {groups.length > 0 ? (
                      <IconButton
                        size="small"
                        aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${code}`}
                        aria-expanded={isExpanded}
                        onClick={() => onToggle(_id)}
                      >
                        <ChevronRightRounded
                          fontSize="small"
                          sx={{ transform: isExpanded ? 'rotate(90deg)' : undefined }}
                        />
                      </IconButton>
                    ) : (
                      <Box sx={{ width: 30, flexShrink: 0 }} />
                    )}
                    <Box sx={{ minWidth: 0 }}>
                      <Box
                        sx={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          columnGap: 0.75,
                        }}
                      >
                        <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>
                          {code}
                        </Typography>
                        <Typography
                          component="span"
                          variant="caption"
                          sx={{
                            color: 'text.secondary',
                            bgcolor: 'action.hover',
                            px: 0.75,
                            borderRadius: radius.pill + 'px',
                          }}
                        >
                          {term
                            ? `${labelFor(term.season)} ${term.academicYear}`
                            : 'Term unavailable'}
                        </Typography>
                      </Box>
                      {course?.name && (
                        <Typography
                          variant="body2"
                          sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}
                        >
                          {course.name}
                        </Typography>
                      )}
                    </Box>
                  </Box>
                </TableCell>
                <OccupancyCells row={offering} />
                <TableCell
                  align="right"
                  title={demand?.reason ?? undefined}
                  sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}
                >
                  {formatUnmetDemand(demand, demandLoading)}
                </TableCell>
              </TableRow>
              {isExpanded && (
                <TableRow>
                  <TableCell colSpan={5} sx={{ py: 1 }}>
                    <Box sx={{ display: 'grid', gap: 2, pl: { xs: 2, sm: 4 } }}>
                      <StudyGroups groups={groups} />
                    </Box>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          );
        })}
      </Table>
    </TableContainer>
  );
}
