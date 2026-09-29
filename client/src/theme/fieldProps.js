/**
 * Label above the input instead of floating inside it (the auth pages' look).
 *   <TextField {...labelAbove} label="GUC email" … />
 * Styles live in theme.js under MuiTextField → `.label-above`.
 */
export const labelAbove = { className: 'label-above', slotProps: { inputLabel: { shrink: true } } };
