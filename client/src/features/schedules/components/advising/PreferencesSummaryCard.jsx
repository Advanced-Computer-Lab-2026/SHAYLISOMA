import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { liquid, monoFamily } from '../../../../theme/tokens';
import { formatDateTime } from '../../../../utils/format';
import { preferenceLabel } from '../../../preferences/preferenceLabels';

const byPriority = (items = []) => [...items].sort((a, b) => a.priority - b.priority);

/**
 * REQ-57/58: the student's latest scheduling preferences, read-only, beside the advising draft.
 * Preferences are requests: the last line says what always comes first.
 */
export default function PreferencesSummaryCard({ preference }) {
  return (
    <Card sx={{ p: 3 }}>
      <Typography variant="h6" component="h2">
        Student preferences
      </Typography>
      {!preference ? (
        <Typography sx={{ color: 'text.secondary', mt: 0.5, fontSize: '0.875rem' }}>
          This student has not submitted any scheduling preferences. You can still create a
          schedule.
        </Typography>
      ) : (
        <>
          <Typography sx={{ color: 'text.secondary', mt: 0.5, fontSize: '0.8125rem' }}>
            Updated {formatDateTime(preference.updatedAt)}
          </Typography>
          {preference.items?.length > 0 && (
            <Stack
              component="ol"
              direction="row"
              useFlexGap
              aria-label="Preferences by priority"
              sx={{ flexWrap: 'wrap', gap: 0.75, listStyle: 'none', m: 0, mt: 1.5, p: 0 }}
            >
              {byPriority(preference.items).map((item) => (
                <Box
                  component="li"
                  key={`${item.kind}-${item.value}-${item.priority}`}
                  sx={{
                    ...liquid.tile,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 0.75,
                    pl: 0.5,
                    pr: 1.25,
                    py: 0.375,
                    borderRadius: 999,
                    fontSize: '0.8125rem',
                    fontWeight: 500,
                  }}
                >
                  {/* The priority as a flat ink bead */}
                  <Box
                    component="span"
                    sx={{
                      minWidth: 22,
                      height: 22,
                      px: 0.5,
                      borderRadius: 999,
                      display: 'inline-grid',
                      placeItems: 'center',
                      fontFamily: monoFamily,
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      color: 'common.white',
                      bgcolor: 'grey.900',
                    }}
                  >
                    <Box
                      component="span"
                      sx={{
                        position: 'absolute',
                        width: '1px',
                        height: '1px',
                        overflow: 'hidden',
                        clip: 'rect(0 0 0 0)',
                      }}
                    >
                      Priority{' '}
                    </Box>
                    {item.priority}
                  </Box>
                  {preferenceLabel(item)}
                </Box>
              ))}
            </Stack>
          )}
          {preference.note && (
            <Typography
              sx={{
                ...liquid.tile,
                mt: 1.5,
                px: 1.5,
                py: 1,
                borderRadius: '14px',
                fontSize: '0.875rem',
                overflowWrap: 'anywhere',
              }}
            >
              <Box component="span" sx={{ fontWeight: 600 }}>
                Student note:{' '}
              </Box>
              {preference.note}
            </Typography>
          )}
          <Typography sx={{ color: 'text.secondary', mt: 1.5, fontSize: '0.75rem' }}>
            Preferences only: they never override mandatory courses, prerequisites, offerings,
            capacity, clashes, credit-hour limits or approved extra-hour rules.
          </Typography>
        </>
      )}
    </Card>
  );
}
