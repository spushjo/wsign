import { useSyncExternalStore } from 'react';

/** True while the media query matches. For markup that differs by width; everything else is CSS. */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (changed) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', changed);
      return () => list.removeEventListener('change', changed);
    },
    () => window.matchMedia(query).matches,
  );
}
/** From a tablet up. */
export const useWide = () => useMediaQuery('(min-width: 640px)');
