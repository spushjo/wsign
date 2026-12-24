import { useId, useState } from 'react';
import type { MouseEvent, ReactNode, Ref } from 'react';
import { Drawing } from '../drawing/Drawing';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { cx } from '../lib/cx';
import { ripple as startRipple } from '../lib/ripple';
import { usePresence } from '../lib/usePresence';
import { Media } from '../media/Media';
import type { MediaData } from '../media/Media';
import { ScrollArea } from '../scroll-area/ScrollArea';
import { SwapIcon } from '../swap-icon/SwapIcon';
import './sidebar-navigation.css';

export interface NavItemData {
  label: string;
  /** Without it the item is a button. */
  href?: string;
  icon?: IconName;
  drawing?: 'clips';
  avatar?: MediaData;
  /** Address of a coloured picture used as an icon. */
  picture?: string;
  /** Takes the colour out of the avatar. */
  grey?: boolean;
  /** Leads to another site: shows an arrow and opens a new tab. */
  external?: boolean;
  /** Small text under the label. */
  note?: string;
  noteShines?: boolean;
  /** Something new is there. */
  dot?: boolean;
  active?: boolean;
  ripple?: boolean;
}
export interface NavItemProps extends NavItemData {
  /** At the right edge. */
  after?: ReactNode;
  onClick?: (e: MouseEvent<HTMLElement>) => void;
  /** Marks an item that stands alone as this component, and gives it the look it has in the sidebar. */
  component?: string;
}

export function NavItem({ label, href, icon, drawing, avatar, picture, grey, external, note, noteShines, dot, active, ripple, after, onClick, component }: NavItemProps) {
  const right = dot ? <div className="dtf-nav-item__dot" /> : after;
  const content = (
    <>
      {icon && <Icon name={icon} size={24} className="dtf-nav-item__icon" />}
      {drawing && <span className="dtf-nav-item__icon dtf-nav-item__icon_drawing"><span className="dtf-clips-icon"><span><Drawing name={drawing} /></span></span></span>}
      {picture && <img src={picture} width={24} height={24} loading="eager" className="dtf-nav-item__icon" />}
      {avatar && <Media {...avatar} className={cx('dtf-nav-item__avatar', grey && 'dtf-nav-item__avatar_grey')} />}
      <span className="dtf-nav-item__label">
        {external ? <span className="dtf-nav-item__external">{label}<Icon name="arrow_up_right" size={16} className="dtf-nav-item__arrow" /></span> : label}
        {note && <span className={cx('dtf-nav-item__note', noteShines && 'dtf-nav-item__note_shining')}>{note}</span>}
      </span>
      {right && <span className="dtf-nav-item__after">{right}</span>}
    </>
  );
  const common = { className: cx('dtf-nav-item', active && 'dtf-nav-item_active', ripple && 'dtf-ripple', component && 'dtf-sidebar-item'), onPointerDown: ripple ? startRipple() : undefined, onClick, 'data-component': component };
  return href === undefined ? <button type="button" {...common}>{content}</button> : <a href={href} target={external ? '_blank' : undefined} {...common}>{content}</a>;
}

export const NavList = ({ id, className, listRef, children }: { id?: string; className?: string; listRef?: Ref<HTMLDivElement>; children: ReactNode }) => <div ref={listRef} id={id} className={cx('dtf-nav-list', className)}>{children}</div>;

export interface NavSectionProps {
  /** Without it the section can't be folded. */
  title?: string;
  open?: boolean;
  onToggle?: () => void;
  children?: ReactNode;
}
/** The title of a section, which folds it. */
export function SectionHeader({ title, open, controls, onClick, component }: { title: string; open: boolean; controls?: string; onClick?: () => void; component?: string }) {
  return (
    <button type="button" className={cx('dtf-nav-header', component && 'dtf-sidebar-item')} aria-expanded={open} aria-controls={controls} onClick={onClick} data-component={component}>
      <span>{title}</span>
      <SwapIcon icons={['chevron_right', 'chevron_down']} second={open} size={16} className="dtf-nav-header__arrow" />
    </button>
  );
}
export function NavSection({ title, open = true, onToggle, children }: NavSectionProps) {
  const id = useId();
  const { ref, present, phase } = usePresence<HTMLDivElement>(open);
  return (
    <div className="dtf-nav-section">
      {title && <SectionHeader title={title} open={open} controls={id} onClick={onToggle} />}
      {present && <NavList id={id} listRef={ref} className={phase && `dtf-nav-list_${phase}`}>{children}</NavList>}
    </div>
  );
}

const stores: [IconName, string][] = [
  ['apple', 'https://apps.apple.com/app/apple-store/id1190484578?pt=106436823&mt=8&ct=pwa-menu'],
  ['google_play', 'https://play.google.com/store/apps/details?id=ru.cmtt.dtf&utm_source=pwa&utm_medium=menu'],
  ['app_gallery', 'https://appgallery.huawei.com/app/C101538015'],
  ['ru_store', 'https://www.rustore.ru/catalog/app/ru.cmtt.dtf'],
];
const Apps = () => (
  <div className="dtf-nav-apps">
    <a className="dtf-nav-apps__code-link" href="/apps"><span className="dtf-nav-apps__code" aria-hidden="true" /></a>
    <p className="dtf-nav-apps__text">QR-код для установки наших приложений.</p>
    <div className="dtf-nav-apps__stores">
      {stores.map(([icon, href]) => <a key={icon} className="dtf-nav-apps__store" href={href} target="_blank" rel="noopener noreferrer"><Icon name={icon} size={24} /></a>)}
    </div>
  </div>
);

export interface SidebarSection { title?: string; items: NavItemData[] }
export interface SidebarNavigationProps {
  /** The apps and the note about recommendations go to the end of the last one. */
  sections: SidebarSection[];
  /** Titles of the sections that are folded at first. */
  folded?: string[];
  onSelect?: (item: NavItemData, e: MouseEvent<HTMLElement>) => void;
}

/** The left column. Hidden below 925px. */
export function SidebarNavigation({ sections, folded: foldedAtFirst = [], onSelect }: SidebarNavigationProps) {
  const [folded, setFolded] = useState(foldedAtFirst);
  return (
    <div className="dtf-sidebar" data-component="sidebar-navigation">
      <ScrollArea className="dtf-sidebar__scroll">
        <div className="dtf-sidebar__sections dtf-sidebar-item">
          {sections.map(({ title, items }, n) => (
            <NavSection key={title ?? n} title={title} open={!title || !folded.includes(title)} onToggle={() => title && setFolded((f) => (f.includes(title) ? f.filter((x) => x !== title) : [...f, title]))}>
              {items.map((item) => <NavItem key={item.label} {...item} onClick={(e) => onSelect?.(item, e)} />)}
              {n === sections.length - 1 && (
                <>
                  <Apps />
                  <p className="dtf-sidebar__terms">Мы используем<br /><a href="/rules-recommendations" target="_blank" rel="noopener">рекомендации.</a></p>
                </>
              )}
            </NavSection>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
