import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AdSlot } from '../ad-slot/AdSlot';
import { Button } from '../button/Button';
import { Drawing } from '../drawing/Drawing';
import { Icon } from '../Icon';
import '../dropdown/dropdown.css';
import { IconButton } from '../icon-button/IconButton';
import { cx } from '../lib/cx';
import { ripple } from '../lib/ripple';
import { useMediaQuery } from '../lib/useMediaQuery';
import { Media } from '../media/Media';
import type { MediaData } from '../media/Media';
import { Navbar } from '../navbar/Navbar';
import { SearchButton } from '../search/Search';
import { NavItem, NavSection } from '../sidebar-navigation/SidebarNavigation';
import type { NavItemData } from '../sidebar-navigation/SidebarNavigation';
import './header.css';

/** A menu that opens from a button. A press outside it and Esc close it. */
function useMenu(openAtFirst = false) {
  const [open, setOpen] = useState(openAtFirst);
  // Only a menu that the person opens moves as it appears.
  const [moves, setMoves] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const press = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', press);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', press); document.removeEventListener('keydown', key); };
  }, [open]);
  return { open, toggle: () => { setMoves(true); setOpen((o) => !o); }, root, surface: cx('dtf-island', moves && 'dtf-surface_opening') };
}

/** Notifications. The account that was recorded has none. */
export function Bell({ openAtFirst, component }: { openAtFirst?: boolean; component?: string }) {
  const { open, toggle, root, surface } = useMenu(openAtFirst);
  return (
    <div className="dtf-bell" ref={root} data-component={component}>
      <button className={cx('dtf-bell__button', open && 'dtf-bell__button_active')} onClick={toggle}><Icon name="bell" size={24} className="dtf-bell__icon" /></button>
      {open && (
        <div className={cx('dtf-bell__popover', surface)}>
          <div className="dtf-notifications dtf-island">
            <Navbar title="Уведомления" className="dtf-notifications__navbar" right={<div className="dtf-dropdown"><IconButton icon="dots" look="filled" className="dtf-ripple" onPointerDown={ripple('center')} /></div>} />
            <div className="dtf-notifications__body dtf-island">
              <div className="dtf-notifications__empty">
                <div>Уведомлений пока нет</div>
                <div>Пишите хорошие статьи, комментируйте, и здесь станет не так пусто</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export interface AccountMenuItem extends NavItemData {
  /** The label of a small button at the right edge. */
  action?: string;
  /** False when the whole item is one button and the label only looks like another. */
  actionIsButton?: boolean;
}
export interface Account {
  name: string;
  nickname: string;
  href: string;
  avatar: MediaData;
  menuAvatar: MediaData;
  menu: { items: AccountMenuItem[] }[];
}

export function AccountButton({ account, openAtFirst, component }: { account: Account; openAtFirst?: boolean; component?: string }) {
  const { open, toggle, root, surface } = useMenu(openAtFirst);
  return (
    <div className="dtf-account" ref={root} data-component={component}>
      <div className="dtf-account__button" onClick={toggle}>
        <Media {...account.avatar} />
        <Icon name="chevron_down" size={20} className="dtf-account__arrow" />
      </div>
      {open && (
        <div className={cx('dtf-account__menu', surface)}>
          <div className="dtf-account__title">Мой профиль</div>
          <div className="dtf-user-card">
            <a className="dtf-user-card__link" href={account.href} />
            <Media {...account.menuAvatar} />
            <div className="dtf-user-card__info">
              <div className="dtf-user-card__title">
                <div className="dtf-user-card__name">{account.name}</div>
                <div className="dtf-user-card__showcase"><div /></div>
              </div>
              <div className="dtf-user-card__nickname">{account.nickname}</div>
            </div>
          </div>
          <div className="dtf-account__sections">
            {account.menu.map(({ items }, n) => (
              <NavSection key={n}>
                {items.map(({ action, actionIsButton, ...item }) => (
                  <NavItem
                    key={item.label}
                    {...item}
                    after={action && (actionIsButton ? <Button size="s" type="minimal">{action}</Button> : <span className="dtf-button dtf-button_s dtf-button_minimal dtf-button_rounded" data-component="button">{action}</span>)}
                  />
                ))}
              </NavSection>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export interface HeaderProps {
  /** Signed in when it is set. */
  account?: Account;
  /** Shows a button that goes back. */
  onBack?: () => void;
  /** What opens in place of the header's middle: a Search. It is given a function that closes it. */
  search?: (close: () => void) => ReactNode;
  onLogin?: () => void;
}

/** The bar at the top. It stays there while the page scrolls. Ctrl+K opens the search. */
export function Header({ account, onBack, search, onLogin }: HeaderProps) {
  const full = useMediaQuery('(min-width: 925px)');
  const [searching, setSearching] = useState(false);
  const canSearch = Boolean(search) && full;
  useEffect(() => {
    if (!canSearch) return;
    const key = (e: KeyboardEvent) => { if (e.code === 'KeyK' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); setSearching(true); } };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [canSearch]);
  return (
    <div className="dtf-bar dtf-bar_top" data-component="header">
      <div className="dtf-header">
        <div className="dtf-header__banner"><style>{':root { --layout-header-height-large: 102px; }'}</style></div>
        <div className="dtf-header__layout">
          <div className="dtf-header__left">
            <a href="/" className="dtf-header__logo"><span><Drawing name="logo" /></span></a>
            {full && <AdSlot />}
          </div>
          <div className="dtf-header__main">
            {onBack && <Button size="l" type="transparent" icon="chevron_left_big" circle className="dtf-header__back dtf-ripple" onPointerDown={ripple('center')} onClick={onBack} />}
            {searching && canSearch && search!(() => setSearching(false))}
          </div>
          <div className="dtf-header__right">
            {full ? (
              <>
                <SearchButton onClick={() => setSearching(true)} />
                {account && <Bell />}
                <a href="/editor"><Button size="l" type="secondary" icon="pen">Написать</Button></a>
                {account ? <AccountButton account={account} /> : (
                  <>
                    <a href="/auth"><Button size="l" type="primary" onClick={onLogin}>Войти</Button></a>
                    <div className="dtf-header__google" />
                  </>
                )}
              </>
            ) : <AdSlot />}
          </div>
        </div>
      </div>
    </div>
  );
}
