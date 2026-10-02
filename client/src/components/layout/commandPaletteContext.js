import { createContext, useContext } from 'react';

export const PaletteContext = createContext({ openPalette: () => {} });

/** `const { openPalette } = useCommandPalette();` (the search pill uses it). */
export const useCommandPalette = () => useContext(PaletteContext);
