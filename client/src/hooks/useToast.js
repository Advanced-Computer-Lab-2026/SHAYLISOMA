import { useSnackbar } from 'notistack';
import { useMemo } from 'react';

/**
 * AGENTS.md §7.3: success toasts auto-hide after 3s, errors stay until closed.
 *
 *   const toast = useToast();
 *   toast.success('Course created');
 *   toast.error(error);            // an ApiError or a string
 */
export function useToast() {
  const { enqueueSnackbar } = useSnackbar();

  return useMemo(
    () => ({
      success: (message) =>
        enqueueSnackbar(message, { variant: 'success', autoHideDuration: 3000 }),
      info: (message) => enqueueSnackbar(message, { variant: 'info', autoHideDuration: 4000 }),
      warning: (message) =>
        enqueueSnackbar(message, { variant: 'warning', autoHideDuration: 5000 }),
      error: (errorOrMessage) =>
        enqueueSnackbar(
          typeof errorOrMessage === 'string'
            ? errorOrMessage
            : (errorOrMessage?.message ?? 'Something went wrong. Please try again.'),
          { variant: 'error', persist: true },
        ),
    }),
    [enqueueSnackbar],
  );
}
