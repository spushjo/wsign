import type { ReactNode } from 'react';
import { cx } from '../lib/cx';
import './navbar.css';

/** The strip on top of a list: a title or tabs on the left, controls on the right. */
export function Navbar({ title, right, className, children }: { title?: ReactNode; right?: ReactNode; className?: string; children?: ReactNode }) {
  return (
    <div className={cx('dtf-navbar', 'dtf-island', className)}>
      {title && <div className="dtf-navbar__title">{title}</div>}
      {children}
      {right && <div className="dtf-navbar__right">{right}</div>}
    </div>
  );
}
