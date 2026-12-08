import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { labelFor } from '../../../constants/labels';
import { recommendGroupChanges } from '../groupRecommendations';

// EF-14
export default function GroupRecommendations({ offering, thresholds, demandLoading }) {
  const demandAvailable = Number.isInteger(offering.recordedDemand?.uniqueStudents);
  const recommendations = demandLoading ? [] : recommendGroupChanges(offering, thresholds);

  return (
    <Box component="section" sx={{ mt: 1.5, pt: 1, borderTop: rowRule }}>
      <Typography component="h3" variant="h6">
        Group recommendations
      </Typography>
      {demandLoading && <Typography variant="body2">Loading recorded demand…</Typography>}
      {!demandLoading && !demandAvailable && (
        <Typography variant="body2">
          {offering.recordedDemand?.reason ?? 'Recorded demand is unavailable.'}
        </Typography>
      )}
      {!demandLoading && demandAvailable && !recommendations.length && (
        <Typography variant="body2">No group changes suggested from the available data.</Typography>
      )}
      {recommendations.length > 0 && (
        <Box component="ul" sx={{ m: 0, pl: 2.5, display: 'grid', gap: 0.75 }}>
          {recommendations.map(({ type, kind, shortfall, source, target }) => (
            <Box component="li" key={type}>
              {kind === 'expand' ? (
                <>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {labelFor(type)} · {shortfall} additional {shortfall === 1 ? 'seat' : 'seats'}{' '}
                    needed
                  </Typography>
                  <Typography variant="body2">
                    Consider increasing capacity in existing groups if rooms can accommodate it, or
                    opening an additional group if a room, time and instructor are available.
                  </Typography>
                </>
              ) : (
                <>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {labelFor(type)} · Consider consolidating group {source.groupNumber} into group{' '}
                    {target.groupNumber}
                  </Typography>
                  <Typography variant="body2">
                    Group {target.groupNumber} would have{' '}
                    {source.assignedCount + target.assignedCount} / {target.capacity} assigned
                    seats. Check student timetable conflicts before moving anyone.
                  </Typography>
                </>
              )}
            </Box>
          ))}
        </Box>
      )}
      <Typography variant="caption" sx={{ display: 'block', mt: 0.75, color: 'text.secondary' }}>
        Estimates use recorded pending extra-hours demand and scheduled seats. Room limits and
        staffing need coordinator confirmation.
      </Typography>
    </Box>
  );
}
