import { glass } from './tokens';

/**
 * Labels now sit above every input by default (theme.js → MuiInputLabel), so this is a no-op
 * kept for older call sites: <TextField {...labelAbove} label="GUC email" … />
 */
export const labelAbove = { className: 'label-above', slotProps: { inputLabel: { shrink: true } } };

/** Pill look for any extra field placed next to the filters (`actions`). */
export const pillFieldSx = {
  '& .MuiOutlinedInput-root': {
    ...glass.pill,
    borderRadius: 999,
    height: 38,
    fontSize: '0.8125rem',
  },
  '& .MuiOutlinedInput-input': { paddingBlock: 0, fontSize: '0.8125rem' },
  '& .MuiOutlinedInput-notchedOutline': { border: 'none' },
};
