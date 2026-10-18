import Box from '@mui/material/Box';
import FormControl from '@mui/material/FormControl';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Typography from '@mui/material/Typography';
import StatusChip from '../../../../components/common/StatusChip';
import { labelFor } from '../../../../constants/labels';
import { monoFamily, sessionTone } from '../../../../theme/tokens';
import { isFull, meetingsLabel, slotCompactLabel, slotOptionLabel } from './slotOptions';

const COMPONENTS = ['LECTURE', 'TUTORIAL', 'LAB'];

const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
};

// Course, then one column per component: the whole draft reads as one dense table
const columns = {
  display: 'grid',
  gridTemplateColumns: {
    xs: '1fr',
    sm: 'minmax(0, 1fr) minmax(0, 1fr)',
    md: 'minmax(200px, 1.25fr) repeat(3, minmax(0, 1fr))',
  },
  columnGap: 1.5,
  rowGap: 1,
  alignItems: 'center',
};

const ellipsis = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

function ComponentHeading({ type }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
      <Box
        aria-hidden
        sx={{ width: 10, height: 10, borderRadius: '3px', bgcolor: sessionTone(type).bg }}
      />
      {labelFor(type)}
    </Box>
  );
}

/**
 * REQ-58: one row per course (mandatory first), with the lecture / tutorial / lab group pickers
 * inline. Read-only drafts show the chosen groups as text. Full groups can't be picked, but a
 * full group that is already chosen stays shown.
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
          px: 1.5,
          pb: 1,
          fontSize: '0.8125rem',
          fontWeight: 600,
          color: 'text.secondary',
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Box>Course</Box>
        {COMPONENTS.map((type) => (
          <ComponentHeading key={type} type={type} />
        ))}
      </Box>
      <Box component="ul" aria-label="Courses" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {courses.map(({ course, slots }) => {
          const mandatory = mandatoryIds.has(String(course?._id));
          return (
            <Box
              component="li"
              key={String(course?._id)}
              sx={{
                ...columns,
                px: 1.5,
                py: 1,
                borderBottom: '1px solid',
                borderColor: 'divider',
                '&:last-of-type': { borderBottom: 0 },
                '&:hover': { bgcolor: 'rgba(255,255,255,.35)' },
              }}
            >
              <Box sx={{ minWidth: 0, gridColumn: { sm: '1 / -1', md: 'auto' } }}>
                <Typography
                  title={course?.name}
                  sx={{ ...ellipsis, fontSize: '0.9375rem', fontWeight: 600, lineHeight: 1.35 }}
                >
                  {course?.name}
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.25 }}>
                  <Typography
                    variant="mono"
                    sx={{ fontSize: '0.8125rem', color: 'text.secondary', whiteSpace: 'nowrap' }}
                  >
                    {course?.code} · {course?.creditHours ?? '—'} CH
                  </Typography>
                  {mandatory && <StatusChip status="PENDING" label="Mandatory" size="small" />}
                </Box>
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
                        pl: 1.5,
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
                    <Box key={type} sx={{ minWidth: 0 }}>
                      <Typography
                        sx={{
                          display: { md: 'none' },
                          fontSize: '0.75rem',
                          color: 'text.secondary',
                        }}
                      >
                        {labelFor(type)}
                      </Typography>
                      {selected ? (
                        <>
                          <Typography sx={{ fontSize: '0.875rem', fontWeight: 600 }}>
                            Group {selected.groupNumber}
                          </Typography>
                          <Typography
                            title={meetingsLabel(selected)}
                            sx={{
                              ...ellipsis,
                              fontFamily: monoFamily,
                              fontSize: '0.75rem',
                              color: 'text.secondary',
                            }}
                          >
                            {meetingsLabel(selected)}
                          </Typography>
                        </>
                      ) : (
                        <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          Not included
                        </Typography>
                      )}
                    </Box>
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
                      renderValue={(value) => {
                        const slot = options.find((option) => String(option._id) === value);
                        return (
                          <Box
                            component="span"
                            title={slot ? slotOptionLabel(slot) : undefined}
                            sx={{
                              ...ellipsis,
                              display: 'block',
                              fontSize: '0.875rem',
                              color: slot ? 'text.primary' : 'text.secondary',
                            }}
                          >
                            <Box component="span" sx={{ display: { md: 'none' } }}>
                              {labelFor(type)}:{' '}
                            </Box>
                            {slot ? slotCompactLabel(slot) : 'Not included'}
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
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
