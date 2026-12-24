import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { Field } from '../field/Field';
import { Icon } from '../Icon';
import type { IconName } from '../icons';
import { LinkButton } from '../link-button/LinkButton';
import { Media } from '../media/Media';
import type { MediaData } from '../media/Media';
import { MenuItem, Popover } from '../popover/Popover';
import './search.css';

export interface SearchOption { label: string; href?: string; icon?: IconName; labelImage?: string; details?: string; avatar?: MediaData }
export interface SearchSection {
  title?: string;
  /** Has a button that empties it. */
  clear?: boolean;
  options: SearchOption[];
}

export function Spinner({ size }: { size: number }) {
  return <div className="dtf-spinner" style={{ width: size, height: size, borderWidth: 2 }} />;
}

/** The button in the header that opens the search. */
export const SearchButton = ({ onClick }: { onClick?: () => void }) => (
  <button className="dtf-search-button" onClick={onClick} data-component="search"><Icon name="search_enhanced" size={24} /></button>
);

export interface SearchPanelProps {
  query: string;
  onQuery?: (query: string) => void;
  sections?: SearchSection[];
  loading?: boolean;
  onClearSection?: (section: SearchSection) => void;
  onSelect?: (option: SearchOption, e?: MouseEvent) => void;
  onClose?: () => void;
}

/** The open search over a darkened page. The arrow keys move through the options, Enter opens one, Esc closes. */
export function SearchPanel({ query, onQuery, sections = [], loading, onClearSection, onSelect, onClose }: SearchPanelProps) {
  const options = sections.flatMap((s) => s.options);
  // "Go to all results" is chosen beforehand, so that Enter searches at once.
  const atFirst = options[0]?.icon === 'enter' ? 0 : -1;
  const [moved, setMoved] = useState<{ of: SearchSection[]; to: number }>();
  const at = moved?.of === sections ? moved.to : atFirst;
  const root = useRef<HTMLDivElement>(null);
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose?.(); return; }
    if (!options.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const to = e.key === 'ArrowDown' ? (at + 1) % options.length : (at <= 0 ? options.length : at) - 1;
      setMoved({ of: sections, to });
      root.current?.querySelectorAll('.dtf-menu-item')[to]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && options[at]) {
      e.preventDefault();
      onSelect?.(options[at]);
    }
  };
  let list: ReactNode;
  if (loading) list = <Spinner size={24} />;
  else if (sections.length) {
    let n = -1;
    list = sections.map((s, i) => (
      <div key={s.title ?? i}>
        {s.title && (
          <div className="dtf-search__heading">
            <div className="dtf-search__title">{s.title}</div>
            {s.clear && <LinkButton onClick={() => onClearSection?.(s)}>Очистить</LinkButton>}
          </div>
        )}
        <div className="dtf-search__list">
          {s.options.map((o) => {
            n += 1;
            return (
              <MenuItem key={o.href ?? o.label} href={o.href} icon={o.icon} art={o.avatar && <Media {...o.avatar} />} labelImage={o.labelImage} details={o.details} focused={n === at} selectable={false} onClick={(e) => onSelect?.(o, e)}>
                {o.label}
              </MenuItem>
            );
          })}
        </div>
      </div>
    ));
  }
  return (
    <div className="dtf-search" ref={root} onKeyDown={keys} data-component="search">
      <div className="dtf-search__underlay" onClick={onClose} />
      <div className="dtf-search__container">
        <Field size="large" onSearch icon="search_enhanced" placeholder="Поиск" value={query} onChange={(e) => onQuery?.(e.target.value)} onClear={query ? () => onQuery?.('') : undefined} autoFocus />
        {list && <Popover width="100%" top="calc(100% + 10px)" maxHeight={812}><div className="dtf-search__sections">{list}</div></Popover>}
      </div>
    </div>
  );
}

export interface SearchProps {
  recent?: SearchSection[];
  /** Gives what is found. While it runs, a spinner shows. */
  find: (query: string) => Promise<SearchSection[]>;
  query?: string;
  onSelect?: SearchPanelProps['onSelect'];
  onClose?: () => void;
}

/** The search with its own state: recent items at first, then what `find` gives for the text. */
export function Search({ recent: recentAtFirst = [], find, query: atFirst = '', onSelect, onClose }: SearchProps) {
  const [query, setQuery] = useState(atFirst);
  const [recent, setRecent] = useState(recentAtFirst);
  const [found, setFound] = useState<{ query: string; sections: SearchSection[] }>();
  const finder = useRef(find);
  finder.current = find;
  const wanted = query.trim();
  useEffect(() => {
    if (!wanted) return;
    let stale = false;
    finder.current(wanted).then((sections) => { if (!stale) setFound({ query: wanted, sections }); });
    return () => { stale = true; };
  }, [wanted]);
  const ready = found?.query === wanted;
  return <SearchPanel query={query} onQuery={setQuery} loading={Boolean(wanted) && !ready} sections={wanted ? (ready ? found.sections : undefined) : recent} onClearSection={() => setRecent([])} onSelect={onSelect} onClose={onClose} />;
}
