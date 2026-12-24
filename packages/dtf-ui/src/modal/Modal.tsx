import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { cx } from '../lib/cx';
import { useWide } from '../lib/useMediaQuery';
import { RoundButton } from '../round-button/RoundButton';
import { ScrollArea } from '../scroll-area/ScrollArea';
import './modal.css';

export interface ModalProps {
  title?: ReactNode;
  onClose?: () => void;
  /** Shows a button that goes to the step before. */
  onBack?: () => void;
  /** Fills a phone's screen, and the content goes under the header: a landing page. */
  landing?: boolean;
  children: ReactNode;
}

/** A window over the darkened page. */
export function Modal({ title, onClose, onBack, landing, children }: ModalProps) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onClose]);
  // On a phone the bars appear only while the content scrolls.
  const wide = useWide();
  return (
    <div className={cx('dtf-modal', landing && 'dtf-modal_landing')} onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }} data-component="modal">
      <div className="dtf-modal__window">
        <div className="dtf-modal__header">
          <div className="dtf-modal__header-main">
            {onBack && <RoundButton icon="back" className="dtf-modal__back" onClick={onBack} />}
            {title && <div className="dtf-modal__title">{title}</div>}
          </div>
          <RoundButton icon="cross" className="dtf-modal__close" onClick={onClose} />
        </div>
        <ScrollArea className="dtf-modal__content" barsShown={wide}>{children}</ScrollArea>
      </div>
    </div>
  );
}

export interface ModalStep {
  title?: ReactNode;
  landing?: boolean;
  /** `go` opens another step by its address. */
  content: (go: (address: string) => void) => ReactNode;
}
export interface ModalStepsProps {
  /** By address, such as `plus` for `?modal=plus`. */
  steps: Record<string, ModalStep>;
  /** Shown when the page has no `?modal=` address. */
  initial?: string;
  /** The step the back button of `initial` leads to. */
  before?: string;
}

const readAddress = () => new URLSearchParams(window.location.search).get('modal') ?? undefined;
const withAddress = (step?: string) => {
  const url = new URL(window.location.href);
  url.searchParams.delete('modal');
  const rest = url.searchParams.toString();
  const all = [rest, step && `modal=${step}`].filter(Boolean).join('&');
  return url.pathname + (all && `?${all}`) + url.hash;
};
let slides = 0;
/** Slides the content while the window takes its new size. A new move cuts the last one short. */
const slide = (direction: 'forward' | 'back', change: () => void) => {
  const root = document.documentElement;
  if (!document.startViewTransition || document.visibilityState === 'hidden') { change(); return; }
  root.dataset.modalTransition = direction;
  const mine = ++slides;
  const run = document.startViewTransition(() => flushSync(change));
  run.ready.catch(() => { /* cut short */ });
  void run.finished.catch(() => { /* cut short */ }).then(() => { if (mine === slides) delete root.dataset.modalTransition; });
};

/** A modal whose steps have addresses of their own (CMP-11). */
export function ModalSteps({ steps, initial, before }: ModalStepsProps) {
  const [step, setStep] = useState(() => { const a = readAddress(); return a && steps[a] ? a : initial; });
  /** The back button shows after any move except its own, also after the browser's Back. The site does the same. */
  const [moved, setMoved] = useState(Boolean(before) && step === initial);

  /** The next popstate comes from our own back button, which also hides itself. */
  const byButton = useRef(false);

  const go = useCallback((to: string) => slide('forward', () => { window.history.pushState({ modalStep: true }, '', withAddress(to)); setStep(to); setMoved(true); }), []);
  const back = useCallback(() => {
    if (!window.history.state?.modalStep) { slide('back', () => { window.history.replaceState(null, '', withAddress(before)); setStep(before); setMoved(false); }); return; }
    byButton.current = true;
    window.history.back();
  }, [initial, before]);
  const close = useCallback(() => { window.history.pushState(null, '', withAddress()); setStep(undefined); setMoved(false); }, []);

  useEffect(() => {
    const pop = () => {
      const own = byButton.current;
      byButton.current = false;
      slide('back', () => { const to = readAddress() ?? initial; setStep(to && steps[to] ? to : undefined); setMoved(!own); });
    };
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }, [steps, initial]);

  const now = step && steps[step];
  if (!now) return null;
  return <Modal title={now.title} landing={now.landing} onClose={close} onBack={moved ? back : undefined}>{now.content(go)}</Modal>;
}
