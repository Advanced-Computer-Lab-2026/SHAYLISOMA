import ChatBubbleOutlineRounded from '@mui/icons-material/ChatBubbleOutlineRounded';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { liquid, monoFamily } from '../../../../theme/tokens';
import { formatDate } from '../../../../utils/format';
import { preferenceLabel } from '../../../preferences/preferenceLabels';

const RULES =
  'Preferences only: they never override mandatory courses, prerequisites, offerings, capacity, clashes, credit-hour limits or approved extra-hour rules.';

const byPriority = (items = []) => [...items].sort((a, b) => a.priority - b.priority);

/**
 * REQ-62: the student's submitted scheduling preferences (REQ-57/58), shown while the advising
 * draft is created and built. One line of chips in priority order; the student's note and the
 * "preferences never override the rules" reminder sit behind icons, so the row stays short.
 * Preferences are optional: without them the row says so and nothing is blocked.
 */
export default function StudentPreferences({ preference, showUpdated = true, sx }) {
  if (!preference) {
    return (
      <Typography variant="body2" sx={{ color: 'text.secondary', ...sx }}>
        No preferences submitted. You can still build the schedule.
      </Typography>
    );
  }

  const items = byPriority(preference.items);

  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: 0.75,
        rowGap: 0.75,
        ...sx,
      }}
    >
      {items.length === 0 ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          No preferences listed.
        </Typography>
      ) : (
        <Box
          component="ol"
          aria-label="Preferences by priority"
          sx={{ display: 'contents', listStyle: 'none', m: 0, p: 0 }}
        >
          {items.map((item) => (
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
              {/* The priority as a small ink bead; screen readers hear "Priority 1" */}
              <Box
                component="span"
                aria-label={`Priority ${item.priority}`}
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
                {item.priority}
              </Box>
              {preferenceLabel(item)}
            </Box>
          ))}
        </Box>
      )}

      {preference.note && (
        <Tooltip title={`Student note: ${preference.note}`} arrow>
          <IconButton size="small" aria-label={`Student note: ${preference.note}`}>
            <ChatBubbleOutlineRounded sx={{ fontSize: 17 }} />
          </IconButton>
        </Tooltip>
      )}
      <Tooltip title={RULES} arrow>
        <IconButton size="small" aria-label={RULES}>
          <InfoOutlined sx={{ fontSize: 17, color: 'text.secondary' }} />
        </IconButton>
      </Tooltip>
      {showUpdated && preference.updatedAt && (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Updated {formatDate(preference.updatedAt)}
        </Typography>
      )}
    </Box>
  );
}
