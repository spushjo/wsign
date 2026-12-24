import { useState } from 'react';
import type { CSSProperties } from 'react';
import { Badges, SubsiteAvatar } from '../author/Author';
import { Button } from '../button/Button';
import type { IconName } from '../icons';
import { cx } from '../lib/cx';
import { useMenu } from '../lib/useMenu';
import { FloatingMenu } from '../popover-menu/FloatingMenu';
import { Media } from '../media/Media';
import type { MediaData } from '../media/Media';
import { Rich } from '../rich/Rich';
import type { RichNode } from '../rich/Rich';
import './subsite-card.css';

const SUBSCRIBE = 'Подписаться';
const UNSUBSCRIBE = 'Отписаться';
const HIDE = 'Скрыть';

export interface SubsiteData {
  name: string;
  nickname: string;
  cover: MediaData;
  /** Which part of the cover shows, from the top. */
  coverY?: string;
  avatar: MediaData;
  badges?: string[][];
  rating?: string;
  since?: { text: string; title: string };
  description?: RichNode[];
  followers: { count: string; word: string }[];
  achievements?: { title: string; media: MediaData }[];
  moreAchievements?: string;
  /** «Подписаться» and names of icons, in order. */
  controls: string[];
}

export interface SubsiteCardProps {
  subsite: SubsiteData;
  preview?: boolean;
  /** Without it the card remembers the choice itself. */
  subscribed?: boolean;
  onSubscribe?: () => void;
  onUnsubscribe?: () => void;
  onHide?: () => void;
}

/** The head of a topic or a profile. `preview` is the small card over a link. */
export function SubsiteCard({ subsite: s, preview, subscribed, onSubscribe, onUnsubscribe, onHide }: SubsiteCardProps) {
  const size = preview ? 's' : 'm';
  const [own, setOwn] = useState(!s.controls.includes(SUBSCRIBE));
  const [notify, setNotify] = useState(s.controls.includes('bell'));
  const on = subscribed ?? own;
  const menu = useMenu();
  const choose = (label: string) => {
    if (label === HIDE) { onHide?.(); return; }
    setOwn(false); setNotify(false); onUnsubscribe?.();
  };
  // A subscriber has a bell in place of the button.
  const others = s.controls.filter((c) => ![SUBSCRIBE, 'bell', 'bell_strike'].includes(c)) as IconName[];
  const controls = (
    <div className={cx('dtf-subsite__buttons', preview && 'dtf-subsite__buttons_compact')} style={{ '--gap': preview ? '4px' : '8px' } as CSSProperties}>
      <div>
        {on
          ? <Button size={size} type="minimal" icon={notify ? 'bell' : 'bell_strike'} className={notify ? 'dtf-subsite__bell' : undefined} onClick={() => setNotify(!notify)} />
          : <Button size={size} type="primary" onClick={() => { setOwn(true); onSubscribe?.(); }}>{SUBSCRIBE}</Button>}
        {others.map((c) => <Button key={c} size={size} type="minimal" icon={c} onClick={c === 'dots' ? menu.toggle : undefined} />)}
      </div>
      <FloatingMenu menu={menu} align="right" options={(on ? [UNSUBSCRIBE, HIDE] : [HIDE]).map((label) => ({ label }))} onSelect={(o) => choose(o.label)} />
    </div>
  );
  return (
    <div className={cx('dtf-subsite', preview ? 'dtf-subsite_preview' : 'dtf-subsite_page')} data-component="subsite-card">
      <div className="dtf-subsite__cover" style={{ '--cover-y': s.coverY } as CSSProperties}><Media {...s.cover} /></div>
      <div className="dtf-subsite__body">
        <div className="dtf-subsite__header">
          <SubsiteAvatar media={s.avatar} size={preview ? 60 : 90} stroke={preview ? 2 : 3} />
          {!preview && controls}
        </div>
        <div className="dtf-subsite__name"><h1>{s.name}</h1><Badges badges={s.badges ?? []} /></div>
        <div className="dtf-subsite__nickname">{s.nickname}</div>
        <div className="dtf-subsite__info">
          {s.rating && <div className="dtf-subsite__rating">{s.rating}</div>}
          {s.since && <div className="dtf-subsite__since" title={s.since.title}>{s.since.text}</div>}
        </div>
        {s.description && <div className="dtf-subsite__description"><Rich nodes={s.description} /></div>}
        <div className="dtf-subsite__followers">{s.followers.map((f) => <div key={f.word}><span>{f.count}</span>{` ${f.word}`}</div>)}</div>
        {s.achievements && (
          <div className="dtf-subsite__achievements">
            {s.achievements.map((a) => <div key={a.title} title={a.title}><Media {...a.media} /></div>)}
            {s.moreAchievements && <Button size="s" type="minimal">{s.moreAchievements}</Button>}
          </div>
        )}
        {preview && <div className="dtf-subsite__controls">{controls}</div>}
      </div>
    </div>
  );
}
