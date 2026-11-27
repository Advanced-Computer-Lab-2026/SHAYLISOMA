import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { Pager } from '../../../components/layout/DenseTable';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { monoFamily, radius, tones } from '../../../theme/tokens';
import { sortAlternatives } from '../alternativesOrder';
import { meetingLine, slotName } from '../slotLabels';

const columns = [
  'Selection',
  'Group',
  'Time and location',
  'Remaining seats',
  'Timetable conflicts',
];
const rowLayout = {
  display: 'grid',
  gridTemplateColumns: '32px minmax(0, .75fr) minmax(0, 1.55fr) minmax(0, .95fr) minmax(0, 1.6fr)',
  gap: 1,
  alignItems: 'center',
};

// REQ-47: page through the full server comparison without discarding the parent's selection.
export default function StaffSlotChangeAlternatives({
  comparison,
  pageSize,
  readOnly,
  selectionEnabled,
  selectedId,
  onSelect,
}) {
  const [requestedPage, setPage] = useState(1);
  const { data, loading, error, reload } = comparison;
  const alternatives = sortAlternatives(data?.alternatives);
  const compatible = alternatives.filter((slot) => slot.isFeasible).length;
  const pages = Math.max(1, Math.ceil(alternatives.length / pageSize));
  const page = Math.min(requestedPage, pages);
  const start = (page - 1) * pageSize;

  return (
    <Box
      component="section"
      aria-label="Alternative groups"
      aria-busy={loading}
      sx={{ containerType: 'inline-size' }}
    >
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'baseline',
          columnGap: 1.5,
          rowGap: 0.25,
          mb: 1,
        }}
      >
        <Typography component="h3" variant="h6">
          Alternative groups
        </Typography>
        {data && !data.reason && !loading && !error && (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {compatible} of {alternatives.length} groups fit
          </Typography>
        )}
      </Box>
      {loading ? (
        <Typography role="status" variant="body2">
          Comparing groups…
        </Typography>
      ) : error ? (
        <>
          <Typography role="alert" variant="body2">
            {error.message ?? 'We couldn’t compare the groups.'}
          </Typography>
          <Button size="small" onClick={reload}>
            Try again
          </Button>
        </>
      ) : data?.reason ? (
        <Typography variant="body2" sx={{ color: 'warning.dark' }}>
          {data.reason}
        </Typography>
      ) : !alternatives.length ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          No other groups exist for this course component in the current term.
        </Typography>
      ) : (
        <RadioGroup
          aria-label="Replacement group"
          value={selectedId}
          onChange={(_event, id) => onSelect(id)}
        >
          <Box role="table" aria-label="Alternative group comparison">
            <Box
              role="row"
              sx={{
                ...rowLayout,
                py: 1,
                px: 1,
                bgcolor: 'action.hover',
                borderStartStartRadius: `${radius.control}px`,
                borderStartEndRadius: `${radius.control}px`,
                color: 'text.secondary',
                fontSize: 12,
                '@container (max-width: 520px)': {
                  position: 'absolute',
                  width: 1,
                  height: 1,
                  clipPath: 'inset(50%)',
                  overflow: 'hidden',
                  p: 0,
                },
              }}
            >
              {columns.map((column, index) => (
                <Box key={column} role="columnheader" aria-label={column}>
                  {index === 0 ? null : column}
                </Box>
              ))}
            </Box>
            {alternatives.slice(start, start + pageSize).map((slot) => {
              const name = slotName(slot);
              const picked = selectedId === slot._id;
              const timetableValid = slot.isTimetableValid;
              return (
                <Box
                  key={slot._id}
                  role="row"
                  sx={{
                    ...rowLayout,
                    borderTop: rowRule,
                    px: 1,
                    py: 1,
                    bgcolor: timetableValid ? 'transparent' : 'grey.100',
                    ...(picked && {
                      bgcolor: 'accent.50',
                      boxShadow: (theme) => `inset 0 0 0 1px ${theme.palette.accent[500]}`,
                    }),
                    '@container (max-width: 520px)': {
                      gridTemplateColumns: '36px minmax(0, 1fr) minmax(0, 1fr)',
                      '& > :nth-of-type(2)': { gridColumn: 'span 2' },
                      '& > :nth-of-type(3)': { gridColumn: 2 },
                      '& > :nth-of-type(5)': { gridColumn: '2 / -1' },
                    },
                  }}
                >
                  <Box role="cell">
                    {readOnly ? (
                      <Typography aria-hidden variant="body2" sx={{ pl: 0.75 }}>
                        —
                      </Typography>
                    ) : (
                      <Radio
                        size="small"
                        value={slot._id}
                        disabled={!selectionEnabled || !slot.isFeasible}
                        slotProps={{ input: { 'aria-label': name } }}
                        sx={{ p: 0.5 }}
                      />
                    )}
                  </Box>
                  <Typography
                    component="div"
                    role="cell"
                    variant="body2"
                    sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}
                  >
                    {name}
                  </Typography>
                  <Box role="cell" sx={{ minWidth: 0 }}>
                    {(slot.meetings ?? []).length ? (
                      slot.meetings.map((meeting, index) => (
                        <Typography key={index} variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                          {meetingLine(meeting)}
                        </Typography>
                      ))
                    ) : (
                      <Typography variant="body2">No meeting information</Typography>
                    )}
                  </Box>
                  <Box role="cell">
                    <Typography
                      component="span"
                      variant="body2"
                      sx={{
                        display: 'inline-block',
                        px: 0.75,
                        borderRadius: `${radius.pill}px`,
                        fontFamily: monoFamily,
                        fontWeight: 600,
                        bgcolor: slot.remainingCapacity ? tones.success.bg : tones.error.bg,
                        color: slot.remainingCapacity ? 'success.main' : 'error.main',
                      }}
                    >
                      {slot.remainingCapacity
                        ? `${slot.remainingCapacity} / ${slot.capacity} left`
                        : `Full · 0 / ${slot.capacity} left`}
                    </Typography>
                  </Box>
                  <Typography
                    component="div"
                    role="cell"
                    variant="body2"
                    sx={{
                      color: timetableValid ? 'text.secondary' : 'warning.dark',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {timetableValid
                      ? 'No timetable clashes'
                      : slot.validationMessage || 'Timetable validation failed.'}
                  </Typography>
                </Box>
              );
            })}
          </Box>
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 0.75,
              pt: 1,
              borderTop: rowRule,
            }}
          >
            <Typography role="status" variant="body2" sx={{ color: 'text.secondary' }}>
              Showing {start + 1}–{Math.min(start + pageSize, alternatives.length)} of{' '}
              {alternatives.length}
            </Typography>
            {pages > 1 && <Pager page={page} pages={pages} onChange={setPage} />}
          </Box>
        </RadioGroup>
      )}
    </Box>
  );
}
