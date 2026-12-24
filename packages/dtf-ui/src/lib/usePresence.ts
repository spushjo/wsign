import { useLayoutEffect, useRef, useState } from 'react';

/**
 * Keeps an element on the page while it leaves. `phase` says which animation to run: `entering` only after a change,
 * never for what is open at first. The element goes when the animations of `leaving` end, or at once if there are none.
 */
export function usePresence<T extends HTMLElement>(open: boolean) {
  const ref = useRef<T>(null);
  const [present, setPresent] = useState(open);
  const [moved, setMoved] = useState(false);
  if (open && !present) { setPresent(true); setMoved(true); }
  const leaving = present && !open;
  useLayoutEffect(() => {
    if (!leaving) return;
    const moves = ref.current?.getAnimations() ?? [];
    if (!moves.length) { setPresent(false); return; }
    let still = true;
    void Promise.allSettled(moves.map((m) => m.finished)).then(() => { if (still) setPresent(false); });
    return () => { still = false; };
  }, [leaving]);
  // What is reopened before it is gone enters again.
  if (leaving && !moved) setMoved(true);
  const phase: 'entering' | 'leaving' | undefined = leaving ? 'leaving' : moved ? 'entering' : undefined;
  return { ref, present, phase };
}
