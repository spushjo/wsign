import type { AnchorHTMLAttributes, CSSProperties, ReactNode } from 'react';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { cx } from '../lib/cx';
import { ScrollArea } from '../scroll-area/ScrollArea';
import './popover.css';

export interface PopoverProps {
  /** Any CSS length. */
  width?: string;
  left?: string;
  top?: string;
  transform?: string;
  maxHeight?: number;
  plain?: boolean;
  className?: string;
  /** Set when the popover is a menu of its own (CMP-10), not a part of Select or Search. */
  component?: string;
  children: ReactNode;
}

/** The floating surface under menus, Select and Search. */
export function Popover({ width, left, top, transform, maxHeight, plain, className, component, children }: PopoverProps) {
  const place = Object.fromEntries(Object.entries({ '--popover-width': width, '--popover-left': left, '--popover-top': top, '--popover-transform': transform }).filter(([, v]) => v !== undefined));
  return (
    <div className={cx('dtf-popover', className)} style={place as CSSProperties} data-component={component}>
      <div className="dtf-popover__surface">
        <ScrollArea plain={plain} style={plain ? undefined : { maxHeight: maxHeight ?? 'none' }}>{children}</ScrollArea>
      </div>
    </div>
  );
}

/** Items one under another. */
export const Menu = ({ children }: { children: ReactNode }) => (
  <div className="dtf-menu">
    {children}
    <div className="dtf-menu__end" />
  </div>
);

export interface MenuItemProps extends Omit<AnchorHTMLAttributes<HTMLElement>, 'children'> {
  children: ReactNode;
  icon?: IconName;
  /** A picture instead of an icon. */
  art?: ReactNode;
  /** A small picture after the label. */
  labelImage?: string;
  /** A second line under the label. */
  details?: ReactNode;
  selected?: boolean;
  /** Has the look of hover, for a menu moved through by keyboard. */
  focused?: boolean;
  /** Selecting it shows a tick, for which it keeps room. */
  selectable?: boolean;
}

export function MenuItem({ children, icon, art, labelImage, details, selected, focused, selectable = true, href, className, ...rest }: MenuItemProps) {
  const classes = cx('dtf-menu-item', (icon || art) && 'dtf-menu-item_with-art', details && 'dtf-menu-item_with-details', selected && 'dtf-menu-item_selected', focused && 'dtf-menu-item_focused', selectable && 'dtf-menu-item_selectable', className);
  const content = (
    <>
      {(icon || art) && <div className={cx('dtf-menu-item__art', icon && 'dtf-menu-item__art_icon')}>{icon ? <Icon name={icon} size={20} /> : art}</div>}
      <div className="dtf-menu-item__label">
        <span>{children}</span>
        {labelImage && <img src={labelImage} className="dtf-menu-item__label-image" />}
      </div>
      {details && <div className="dtf-menu-item__details">{details}</div>}
      {selected && selectable && <Icon name="tick" size={20} className="dtf-menu-item__tick" />}
    </>
  );
  return href !== undefined ? <a {...rest} href={href} tabIndex={-1} className={classes}>{content}</a> : <div {...rest} tabIndex={-1} className={classes}>{content}</div>;
}
