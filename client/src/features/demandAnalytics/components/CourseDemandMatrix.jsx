import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { SLOT_TYPES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { radius, tones } from '../../../theme/tokens';
import { bands, formatMetric, metricBand } from '../demandMetrics';

function bandStyle(band) {
  const tone = tones[band.tone];
  return { bgcolor: band.soft ? 'action.hover' : tone.bg, color: tone.fg };
}

export default function CourseDemandMatrix({ rows, mode, component, onSelect, fill }) {
  const columns = component ? [component] : Object.values(SLOT_TYPES);
  const legend =
    mode === 'shortage'
      ? [{ ...bands[0], label: 'No shortage' }, { ...bands[3], label: 'Shortage' }, bands[4]]
      : bands;
  return (
    <>
      <Box
        aria-label="Heatmap legend"
        sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 1.25 }}
      >
        {legend.map((band) => (
          <Typography
            key={band.value}
            variant="caption"
            sx={{
              ...bandStyle(band),
              px: 1,
              py: 0.25,
              borderRadius: `${radius.pill}px`,
            }}
          >
            {band.label}
          </Typography>
        ))}
      </Box>
      <TableContainer
        className="course-matrix-scroll"
        sx={{
          minHeight: 0,
          overflow: 'auto',
          maxHeight: { xs: '50dvh', md: fill ? 'none' : '50dvh' },
          flex: fill ? { md: '1 1 0' } : undefined,
        }}
      >
        <Table
          size="small"
          stickyHeader
          aria-label="Course demand by component"
          sx={{ minWidth: 450, tableLayout: 'fixed' }}
        >
          <TableHead>
            <TableRow>
              <TableCell sx={{ width: columns.length === 1 ? '66%' : '40%' }}>
                Course offering
              </TableCell>
              {columns.map((type) => (
                <TableCell key={type} align="center">
                  {labelFor(type)}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow hover key={row._id}>
                <TableCell component="th" scope="row">
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {row.course.name}
                  </Typography>
                  <Typography variant="mono" sx={{ color: 'text.secondary' }}>
                    {row.course.code}
                  </Typography>
                </TableCell>
                {columns.map((type) => {
                  const cell = row.components[type];
                  return (
                    <TableCell key={type} align="center" sx={{ px: 0.5 }}>
                      {cell ? (
                        <ButtonBase
                          onClick={() => onSelect(row, type)}
                          aria-label={`${row.course.code} ${labelFor(type)}, ${formatMetric(cell[mode], mode)}. View details`}
                          sx={{
                            ...bandStyle(metricBand(cell, mode)),
                            width: '100%',
                            maxWidth: 155,
                            minHeight: 44,
                            px: 0.5,
                            borderRadius: `${radius.control}px`,
                            flexDirection: 'column',
                            '&.Mui-focusVisible': { outline: '2px solid', outlineOffset: 2 },
                          }}
                        >
                          <Typography
                            variant="body2"
                            sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}
                          >
                            {formatMetric(cell[mode], mode)}
                          </Typography>
                          <Typography variant="caption">
                            {!Number.isFinite(cell[mode])
                              ? 'Unavailable'
                              : mode === 'occupancy'
                                ? `${cell.assigned} / ${cell.capacity} seats`
                                : mode === 'shortage'
                                  ? 'seats needed'
                                  : `${cell.unmet} recorded unmet`}
                          </Typography>
                        </ButtonBase>
                      ) : (
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                          N/A
                        </Typography>
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </>
  );
}
