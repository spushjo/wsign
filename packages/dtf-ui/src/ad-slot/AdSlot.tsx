import type { ReactNode } from 'react';
import './ad-slot.css';

/** The place of an advertisement. It is empty: advertisements are out of scope. */
export const AdSlot = ({ children }: { children?: ReactNode }) => (
  <div className="dtf-ad-slot dtf-island" style={{ width: '100%', height: 'auto' }}>
    <div className="dtf-ad-slot__content">{children}</div>
    <div />
  </div>
);
