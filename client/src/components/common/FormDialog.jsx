import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';

/**
 * Short create/edit forms (long forms get their own page).
 *
 *   <FormDialog open={open} title="Add course" submitLabel="Add course" loading={saving}
 *               onSubmit={handleSubmit} onClose={() => setOpen(false)}>
 *     <TextField label="Code" … />
 *   </FormDialog>
 * Pressing Enter submits. Cancel is on the left, the primary action on the right.
 */
export default function FormDialog({
  open,
  title,
  description,
  submitLabel = 'Save',
  loading = false,
  onSubmit,
  onClose,
  maxWidth = 'sm',
  children,
}) {
  const handleSubmit = (event) => {
    event.preventDefault();
    if (!loading) onSubmit?.(event);
  };

  return (
    <Dialog
      open={open}
      onClose={loading ? undefined : onClose}
      maxWidth={maxWidth}
      fullWidth
      slotProps={{ paper: { component: 'form', onSubmit: handleSubmit, noValidate: true } }}
    >
      <DialogTitle>{title}</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 1, pt: '8px !important' }}>
        {description && (
          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>
            {description}
          </Typography>
        )}
        {children}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={loading} color="inherit">
          Cancel
        </Button>
        <Button
          type="submit"
          variant="contained"
          disabled={loading}
          startIcon={loading ? <CircularProgress size={16} color="inherit" /> : null}
        >
          {submitLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
