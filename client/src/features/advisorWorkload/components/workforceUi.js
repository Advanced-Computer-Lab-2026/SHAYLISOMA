export const whiteSurface = {
  background: (theme) => theme.palette.background.paper,
  backdropFilter: 'none',
  WebkitBackdropFilter: 'none',
};
export const whiteInput = { '& .MuiInputBase-root': { bgcolor: 'background.paper' } };
export const secondaryButton = { ...whiteSurface, borderColor: 'divider' };
export const specializationLabels = {
  GRADUATION_DRAFT: 'Graduation planning',
  SCHEDULE_PREPARATION: 'Advising schedule preparation',
  SLOT_CHANGE: 'Slot-change requests',
  ACADEMIC_RECOVERY: 'Probation and academic recovery',
};
export const availabilityLabel = (row) =>
  row.isOnLeave
    ? 'On leave'
    : row.availability === 'LIMITED'
      ? 'Limited availability'
      : 'Fully available';

export const graduationPermissionNote =
  'The original advisor must authorize access because graduation drafts are private.';
export const reviewFooter = {
  flexWrap: 'wrap',
  gap: 0.75,
  '& > :not(style) ~ :not(style)': { ml: 0 },
  '& .MuiButton-root': { whiteSpace: 'normal' },
};
