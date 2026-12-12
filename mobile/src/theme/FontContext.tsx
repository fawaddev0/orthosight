import { createContext, useContext } from 'react';

/** When bundled fonts fail to load, render all text with the platform font. */
export const FontFallbackContext = createContext(false);
export function useFontFallback() { return useContext(FontFallbackContext); }
