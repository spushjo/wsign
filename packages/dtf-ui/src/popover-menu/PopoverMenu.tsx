import { Menu, MenuItem, Popover } from '../popover/Popover';
import type { PopoverProps } from '../popover/Popover';
import type { IconName } from '../icons';

export interface MenuOption {
  label: string;
  href?: string;
  icon?: IconName;
  selected?: boolean;
}

/** A menu that opens at a point of the page. */
export function PopoverMenu({ options, onSelect, ...place }: { options: MenuOption[]; onSelect?: (option: MenuOption) => void } & Pick<PopoverProps, 'width' | 'left' | 'top' | 'transform'>) {
  return (
    <Popover {...place} component="popover-menu" className="dtf-popover_opening">
      <Menu>{options.map((o) => <MenuItem key={o.label} href={o.href} icon={o.icon} selected={o.selected} onClick={() => onSelect?.(o)}>{o.label}</MenuItem>)}</Menu>
    </Popover>
  );
}
