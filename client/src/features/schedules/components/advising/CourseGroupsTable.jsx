import Box from '@mui/material/Box';
import FormControl from '@mui/material/FormControl';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { labelFor } from '../../../../constants/labels';
import { monoFamily, sessionTone } from '../../../../theme/tokens';
import { isFull, meetingsLabel, slotChipLabel, slotOptionLabel } from './slotOptions';

const COMPONENTS = ['LECTURE', 'TUTORIAL', 'LAB'];

const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
};

// Course, one column per session type, then the credit hours: the draft reads as one table
const columns = {
  display: 'grid',
  gridTemplateColumns: {
    xs: '1fr',
    sm: 'minmax(0, 1fr) minmax(0, 1fr)',
    md: 'minmax(190px, 1.3fr) repeat(3, minmax(0, 1fr)) 44px',
  },
  columnGap: 1,
  rowGap: 1,
  alignItems: 'center',
};

const ellipsis = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

// A picked group: a solid chip of its session colour. Nothing picked: a dashed "Choose …" well.
const chip = (slot, type) => {
  const tone = sessionTone(type);
  return slot
    ? { bgcolor: tone.bg, color: tone.fg, fontWeight: 600 }
    : { color: 'text.secondary', outline: '1px dashed rgba(17,17,17,.2)', outlineOffset: -1 };
};

/**
 * REQ-58: one row per course (mandatory first, tinted gold), with the lecture / tutorial / lab
 * group pickers inline; the chosen group shows as a solid session-colour chip. Read-only drafts
 * show the same chips without a picker. Full groups can't be picked, but a full group that is
 * already chosen stays shown.
 */
export default function CourseGroupsTable({
  courses,
  selectedSlots,
  mandatoryIds,
  readOnly,
  onChange,
}) {
  return (
    <Box>
      {/* Column headings (the pickers carry their own labels for screen readers) */}
      <Box
        aria-hidden
        sx={{
          ...columns,
          display: { xs: 'none', md: 'grid' },
          pl: 2.5,
          pr: 2.5,
          py: 1.25,
          fontSize: '0.8125rem',
          fontWeight: 600,
          color: 'text.secondary',
        }}
      >
        <Box>Course</Box>
        {COMPONENTS.map((type) => (
          <Box key={type} sx={{ textAlign: 'center' }}>
            {labelFor(type)}s
          </Box>
        ))}
        <Box sx={{ textAlign: 'right' }}>Hrs</Box>
      </Box>
      <Box component="ul" aria-label="Courses" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {courses.map(({ course, slots }) => {
          const mandatory = mandatoryIds.has(String(course?._id));
          const anyPicked = selectedSlots.some(
            (slot) => String(slot.course?._id) === String(course?._id),
          );
          return (
            <Box
              component="li"
              key={String(course?._id)}
              sx={{
                ...columns,
                pl: 2.5,
                pr: 2.5,
                py: 1,
                minHeight: 62,
                borderTop: '1px solid',
                borderColor: 'divider',
                bgcolor: mandatory ? 'rgba(125,92,246,.08)' : 'transparent',
              }}
            >
              <Box sx={{ minWidth: 0, gridColumn: { sm: '1 / -1', md: 'auto' } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                  <Typography
                    title={course?.name}
                    sx={{ ...ellipsis, fontSize: '0.9375rem', fontWeight: 600, lineHeight: 1.35 }}
                  >
                    {course?.name}
                  </Typography>
                  {mandatory && (
                    <Box
                      component="span"
                      sx={{
                        flexShrink: 0,
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: 'ember.700',
                        bgcolor: 'ember.100',
                        borderRadius: 999,
                        px: 1,
                        py: 0.125,
                      }}
                    >
                      Mandatory
                    </Box>
                  )}
                </Box>
                <Typography
                  variant="mono"
                  component="p"
                  sx={{ fontSize: '0.8125rem', color: 'text.secondary', whiteSpace: 'nowrap' }}
                >
                  {course?.code}
                  <Box component="span" sx={{ display: { md: 'none' } }}>
                    {' '}
                    · {course?.creditHours ?? '—'} CH
                  </Box>
                </Typography>
              </Box>
              {COMPONENTS.map((type) => {
                const options = slots
                  .filter((slot) => slot.type === type)
                  .sort((a, b) => Number(a.groupNumber ?? 0) - Number(b.groupNumber ?? 0));
                const selected = selectedSlots.find(
                  (slot) => String(slot.course?._id) === String(course?._id) && slot.type === type,
                );
                const labelId = `group-${course?._id}-${type}`;
                const label = `${course?.name ?? course?.code} ${labelFor(type).toLowerCase()} group`;
                // A course without this component: nothing to pick
                if (!options.length)
                  return (
                    <Typography
                      key={type}
                      sx={{
                        display: { xs: 'none', md: 'block' },
                        color: 'text.disabled',
                        fontSize: '0.875rem',
                        pl: 1.25,
                      }}
                    >
                      <span aria-hidden>—</span>
                      <Box component="span" sx={visuallyHidden}>
                        No {labelFor(type).toLowerCase()}
                      </Box>
                    </Typography>
                  );
                if (readOnly)
                  return (
                    <Tooltip
                      key={type}
                      title={selected ? meetingsLabel(selected) : ''}
                      describeChild
                    >
                      <Box
                        sx={{
                          ...ellipsis,
                          ...chip(selected, type),
                          ...(!selected && { outline: 0 }),
                          minWidth: 0,
                          px: 1.25,
                          py: 0.875,
                          borderRadius: '10px',
                          fontSize: '0.8125rem',
                        }}
                      >
                        <Box component="span" sx={{ display: { md: 'none' } }}>
                          {labelFor(type)}:{' '}
                        </Box>
                        {selected ? slotChipLabel(selected) : 'Not included'}
                      </Box>
                    </Tooltip>
                  );
                return (
                  <FormControl key={type} size="small" fullWidth sx={{ minWidth: 0 }}>
                    <Box component="span" id={labelId} sx={visuallyHidden}>
                      {label}
                    </Box>
                    <Select
                      labelId={labelId}
                      displayEmpty
                      value={selected ? String(selected._id) : ''}
                      onChange={(event) => onChange(course?._id, type, event.target.value)}
                      sx={{
                        ...chip(selected, type),
                        borderRadius: '10px',
                        background: selected ? undefined : 'transparent',
                        '& fieldset': { border: '0 !important' },
                        '& .MuiSelect-select': {
                          py: '8px !important',
                          pl: '12px !important',
                          fontSize: '0.8125rem',
                        },
                        '& .MuiSelect-icon': { color: 'inherit' },
                      }}
                      renderValue={(value) => {
                        const slot = options.find((option) => String(option._id) === value);
                        return (
                          <Box
                            component="span"
                            title={slot ? slotOptionLabel(slot) : undefined}
                            sx={{ ...ellipsis, display: 'block', fontFamily: 'inherit' }}
                          >
                            <Box component="span" sx={{ display: { md: 'none' } }}>
                              {labelFor(type)}:{' '}
                            </Box>
                            {slot ? slotChipLabel(slot) : `Choose ${labelFor(type).toLowerCase()}`}
                          </Box>
                        );
                      }}
                    >
                      <MenuItem value="">
                        <em>Do not include</em>
                      </MenuItem>
                      {options.map((slot) => (
                        <MenuItem
                          key={String(slot._id)}
                          value={String(slot._id)}
                          // a full group can't be added, but one already chosen stays shown
                          disabled={isFull(slot) && slot._id !== selected?._id}
                          sx={{ whiteSpace: 'normal' }}
                        >
                          {slotOptionLabel(slot)}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                );
              })}
              <Typography
                sx={{
                  display: { xs: 'none', md: 'block' },
                  textAlign: 'right',
                  fontFamily: monoFamily,
                  fontSize: '0.875rem',
                  fontWeight: anyPicked ? 600 : 400,
                  color: anyPicked ? 'text.primary' : 'text.secondary',
                }}
              >
                {course?.creditHours ?? '—'}
              </Typography>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
