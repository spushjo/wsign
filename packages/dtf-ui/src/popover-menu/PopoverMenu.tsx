import '../lib/menu.css';
import { Menu, MenuItem, Popover } from '../popover/Popover';
import type { PopoverProps } from '../popover/Popover';
import type { IconName } from '../icons';

export interface MenuOption {
  label: string;
  href?: string;
  icon?: IconName;
  selected?: boolean;
}
export interface PopoverMenuProps extends Pick<PopoverProps, 'width' | 'left' | 'top' | 'transform' | 'surface'> {
  options: MenuOption[];
  onSelect?: (option: MenuOption) => void;
}

/** A menu at a point of the page. */
export function PopoverMenu({ options, onSelect, surface = { className: 'dtf-surface_entering' }, ...place }: PopoverMenuProps) {
  return (
    <Popover {...place} surface={surface} component="popover-menu">
      <Menu>{options.map((o) => <MenuItem key={o.label} href={o.href} icon={o.icon} selected={o.selected} onClick={() => onSelect?.(o)}>{o.label}</MenuItem>)}</Menu>
    </Popover>
  );
}
