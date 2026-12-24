import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { cx } from '../lib/cx';
import './scroll-area.css';

declare const ScrollTimeline: { new (options: { source: Element; axis: 'block' }): AnimationTimeline };
const linked = typeof window !== 'undefined' && 'ScrollTimeline' in window;

/** The site's bars start to fade 1118 to 1122 ms after the pointer's last move (baseline/motion/actions.json). A frame passes before the fade shows. */
const HIDE_AFTER = 1100;

interface Props {
  className?: string;
  style?: CSSProperties;
  /** Native scrolling with the bar hidden, as in Select. */
  plain?: boolean;
  /** The bars show after the pointer moves and fade out later. This is how they start. */
  barsShown?: boolean;
  /** Where the content is scrolled to at first, in px. */
  scrollTop?: number;
  children: ReactNode;
}

/** Scrolls its content under its own thin bars. Padding of the root moves inside, so the content scrolls through it. */
export function ScrollArea({ className, style, plain, barsShown = false, scrollTop = 0, children }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const [pad, setPad] = useState([0, 0, 0, 0]);
  const [bar, setBar] = useState({ share: 1, at: 0 });
  const [shown, setShown] = useState(barsShown);

  useLayoutEffect(() => {
    const h = host.current; const v = view.current;
    if (plain || !h || !v) return;
    const measure = () => {
      const c = getComputedStyle(h);
      const next = [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft].map(parseFloat);
      setPad((old) => (old.every((x, i) => x === next[i]) ? old : next));
      const share = v.scrollHeight > v.clientHeight + 1 ? v.clientHeight / v.scrollHeight : 1;
      const at = share < 1 ? v.scrollTop / (v.scrollHeight - v.clientHeight) : 0;
      setBar((old) => (old.share === share && old.at === at ? old : { share, at }));
    };
    if (scrollTop) v.scrollTop = scrollTop;
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(h);
    if (v.firstElementChild) seen.observe(v.firstElementChild);
    v.addEventListener('scroll', measure, { passive: true });
    let timer = 0;
    const move = () => { setShown(true); clearTimeout(timer); timer = window.setTimeout(() => setShown(false), HIDE_AFTER); };
    h.addEventListener('pointermove', move);
    return () => { seen.disconnect(); v.removeEventListener('scroll', measure); h.removeEventListener('pointermove', move); clearTimeout(timer); };
  }, [plain, scrollTop]);

  // The thumb follows the scrolling by itself where the browser can do that. It has a short delay at its end,
  // beyond where scrolling can reach, so a finished animation leaves the thumb at rest, as recorded (OBSERVATIONS.md).
  const thumb = useRef<HTMLDivElement>(null);
  const scrolls = bar.share < 1;
  useEffect(() => {
    if (!scrolls || !linked || !thumb.current || !view.current) return;
    const run = thumb.current.animate({ transform: ['translateY(0)', 'translateY(calc(100cqh - 100%))'] }, { timeline: new ScrollTimeline({ source: view.current, axis: 'block' }), duration: 1000, endDelay: 1, rangeEnd: '100.2%' } as KeyframeAnimationOptions);
    return () => run.cancel();
  }, [scrolls]);

  if (plain) return <div className={cx('dtf-scroll', className)} style={style}><div className="dtf-scroll__plain">{children}</div></div>;
  const [top, right, bottom, left] = pad;
  const Bar = ({ axis, share, at }: { axis: 'x' | 'y'; share: number; at: number }) => (
    <div className={cx('dtf-scroll__bar', `dtf-scroll__bar_${axis}`, share < 1 ? shown && 'dtf-scroll__bar_shown' : 'dtf-scroll__bar_idle')} style={{ '--share': share, '--at': linked ? 0 : at } as CSSProperties}>
      <div className="dtf-scroll__track"><div className="dtf-scroll__thumb" ref={axis === 'y' ? thumb : undefined} /></div>
    </div>
  );
  return (
    <div ref={host} className={cx('dtf-scroll', 'dtf-scroll_custom', className)} style={style}>
      <div
        ref={view}
        tabIndex={-1}
        className={cx('dtf-scroll__view', scrolls && 'dtf-scroll__view_y')}
        style={{ margin: `0 ${-right - left}px ${-top - bottom}px 0`, top: -top, left: -left, width: `calc(100% + ${left + right}px)`, padding: `${top}px ${right}px ${bottom}px ${left}px` }}
      >
        {children}
      </div>
      {Bar({ axis: 'x', share: 1, at: 0 })}
      {Bar({ axis: 'y', ...bar })}
    </div>
  );
}
