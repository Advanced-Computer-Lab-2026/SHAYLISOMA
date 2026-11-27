import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { monoFamily } from '../../../theme/tokens';
import MiniWeek from '../../schedules/components/MiniWeek';
import { changeCount, compareGroups, groupTitle, sessionCount } from '../swapGroups';

const summaryStyle = {
  cursor: 'pointer',
  fontSize: 13,
  fontWeight: 600,
  py: 0.75,
  '&:focus-visible': { outline: '2px solid', outlineColor: 'accent.500', borderRadius: 1 },
};

/**
 * REQ-35/36: what a move would change, course by course: each session now → after the move,
 * with the changed ones highlighted. Both whole weeks sit behind "Show both weeks", so the
 * comparison stays readable and the miniature grids never take over the page.
 */
export default function GroupComparison({ current, desired, currentLabel = 'Now', desiredLabel }) {
  const rows = compareGroups(current, desired);
  const changed = changeCount(rows);
  const total = sessionCount(rows);
  const target = desiredLabel ?? groupTitle(desired);

  return (
    <Box>
      <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>
        {changed === 0
          ? 'No session changes.'
          : `${changed} of ${total} sessions change. Courses stay the same.`}
      </Typography>
      <Box
        component="ul"
        aria-label={`Changes from ${groupTitle(current)} to ${target}`}
        sx={{ listStyle: 'none', m: 0, p: 0 }}
      >
        {rows.map((row) => (
          <Box component="li" key={row.code} sx={{ py: 1, borderTop: rowRule }}>
            <Typography sx={{ fontSize: 13.5, fontWeight: 600, overflowWrap: 'anywhere' }}>
              <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 12.5, mr: 0.75 }}>
                {row.code}
              </Box>
              {row.name}
            </Typography>
            {row.sessions.map((session) => (
              <Box
                key={session.type}
                sx={{
                  mt: 0.5,
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: 'minmax(0, 1fr)',
                    sm: 'minmax(0, 1fr) 20px minmax(0, 1fr)',
                  },
                  alignItems: 'center',
                  columnGap: 1,
                  rowGap: 0.25,
                  fontSize: 12.5,
                  fontFamily: monoFamily,
                }}
              >
                <Box component="span" sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>
                  <Box component="span" sx={{ fontFamily: 'inherit', display: { sm: 'none' } }}>
                    {currentLabel}:{' '}
                  </Box>
                  {session.from}
                </Box>
                <ArrowForwardRounded
                  aria-hidden
                  sx={{
                    display: { xs: 'none', sm: 'block' },
                    fontSize: 16,
                    color: 'text.disabled',
                  }}
                />
                <Box
                  component="span"
                  sx={{
                    overflowWrap: 'anywhere',
                    ...(session.changed
                      ? { color: 'accent.700', fontWeight: 600 }
                      : { color: 'text.secondary' }),
                  }}
                >
                  <Box component="span" sx={{ fontFamily: 'inherit', display: { sm: 'none' } }}>
                    {target}:{' '}
                  </Box>
                  {session.changed ? session.to : 'Same'}
                  {/* the change is in words too, never colour alone */}
                  {session.changed && (
                    <Box
                      component="span"
                      sx={{
                        position: 'absolute',
                        width: 1,
                        height: 1,
                        overflow: 'hidden',
                        clip: 'rect(0 0 0 0)',
                      }}
                    >
                      {' '}
                      (changes)
                    </Box>
                  )}
                </Box>
              </Box>
            ))}
          </Box>
        ))}
      </Box>
      <Box component="details" sx={{ mt: 0.5, borderTop: rowRule }}>
        <Box component="summary" sx={summaryStyle}>
          Show both weeks
        </Box>
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
            pb: 1,
          }}
        >
          {[
            [`${currentLabel} · ${groupTitle(current)}`, current],
            [target, desired],
          ].map(([label, group]) => (
            <Box key={label} sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: 12.5, fontWeight: 600, mb: 0.75 }}>{label}</Typography>
              <MiniWeek items={group?.items ?? []} />
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
