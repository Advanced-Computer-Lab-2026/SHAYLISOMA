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
import { bands, formatMetric, metricBand, shortageBands } from '../demandMetrics';

function bandStyle(band) {
  const tone = tones[band.tone];
  return { bgcolor: tone.bg, color: tone.fg };
}

export default function CourseDemandMatrix({ rows, mode, component, onSelect, tableRef }) {
  const columns = component ? [component] : Object.values(SLOT_TYPES);
  const legend = mode === 'shortage' ? shortageBands : bands;
  return (
    <>
      <Box
        aria-label="Heatmap legend"
        sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 1.25 }}
      >
        {legend.map((band) => (
          <Typography
            key={band.label}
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
      <TableContainer ref={tableRef} sx={{ flex: '1 1 0', minHeight: 0, overflowY: 'hidden' }}>
        <Table
          size="small"
          aria-label="Course demand by component"
          sx={{ minWidth: 450, tableLayout: 'fixed' }}
        >
          <TableHead>
            <TableRow sx={{ height: 36, '& > th': { py: 0 } }}>
              <TableCell scope="col" sx={{ width: columns.length === 1 ? '66%' : '40%' }}>
                Course
              </TableCell>
              {columns.map((type) => (
                <TableCell key={type} scope="col" align="center" sx={{ px: 0.5 }}>
                  {labelFor(type)}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow hover key={row._id} sx={{ height: 52, '& > *': { py: 0 } }}>
                <TableCell
                  component="th"
                  scope="row"
                  sx={{ 'tr:last-child > &': { borderBottomColor: 'transparent' } }}
                >
                  <Typography
                    variant="body2"
                    noWrap
                    title={row.course.name}
                    sx={{ fontWeight: 600 }}
                  >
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
                          {mode === 'occupancy' && Number.isFinite(cell.occupancy) && (
                            <Typography variant="caption">
                              {cell.assigned} / {cell.capacity} seats
                            </Typography>
                          )}
                          {mode === 'pressure' && cell.unmet > 0 && (
                            <Typography variant="caption">{cell.unmet} unmet</Typography>
                          )}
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
