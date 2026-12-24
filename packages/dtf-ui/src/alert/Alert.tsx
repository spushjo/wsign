import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Icon } from '../Icon';
import { LinkButton } from '../link-button/LinkButton';
import { RoundButton } from '../round-button/RoundButton';
import './alert.css';

export interface AlertProps {
  type: 'success' | 'error' | 'warning';
  children: ReactNode;
  /** Replaces the cross with a button. */
  action?: { label: string; onClick?: () => void };
  onClose?: () => void;
  style?: CSSProperties;
}

const icons = { success: 'circle_tick', error: 'circle_cross', warning: 'circle_attention' } as const;

/** The cross removes it. */
export function Alert({ type, children, action, onClose, style }: AlertProps) {
  const [closed, setClosed] = useState(false);
  if (closed) return null;
  return (
    <div className="dtf-alert" style={style} data-component="alert">
      <Icon name={icons[type]} size={24} className="dtf-alert__icon" />
      <p className="dtf-alert__text">{children}</p>
      {action ? <LinkButton size="small" className="dtf-alert__action" onClick={action.onClick}>{action.label}</LinkButton> : <RoundButton icon="cross" small className="dtf-alert__close" onClick={() => { setClosed(true); onClose?.(); }} />}
    </div>
  );
}
