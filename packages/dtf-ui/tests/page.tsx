// Puts one component on a page: /?demo=<name>. The tests in behaviour.mjs use it.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import '../src/styles/index.css';
import * as ui from '../src/index';
import { demo } from '../src/demo/demo';

const said: string[] = [];
(window as unknown as { said: string[] }).said = said;
const say = (what: string) => () => { said.push(what); };

/** Which way the modal slid, in order. */
const slides: string[] = [];
(window as unknown as { slides: string[] }).slides = slides;
new MutationObserver(() => { const d = document.documentElement.dataset.modalTransition; if (d) slides.push(d); }).observe(document.documentElement, { attributeFilter: ['data-modal-transition'] });

const find = (q: string) => Promise.resolve(demo.search(q === 'ъ' ? 'open_no-results' : 'open_results'));
const search = (close: () => void) => <ui.Search recent={demo.search('open_recent')} find={find} onClose={close} />;

const Alerts = () => { const [n, setN] = useState(0); return <><button id="show" onClick={() => setN(n + 1)}>show</button>{n > 0 && <ui.Alert key={n} type="success">Ссылка скопирована</ui.Alert>}</>; };
const Modal = () => { const [open, setOpen] = useState(false); return <><button id="show" onClick={() => setOpen(true)}>show</button>{open && <ui.Modal title="47K" onClose={() => setOpen(false)}><p>text</p></ui.Modal>}</>; };
const TabBar = () => { const [active, setActive] = useState('/'); return <ui.TabBar active={active} onSelect={setActive} items={[{ href: '/', icon: 'home_thin' }, { href: '/discovery', icon: 'search_thin' }]} />; };
const steps: Record<string, ui.ModalStep> = {
  plus: { landing: true, content: (go) => <ui.PlusLanding features={demo.get<ui.PlusFeature[]>('modal/features')} onPromocode={() => go('plus/promocode')} /> },
  'plus/promocode': { content: () => <ui.PlusPromocode /> },
};
const thread: ui.CommentData[] = [{ ...demo.comment('top-level_replies-expanded') }, demo.comment('nested'), { ...demo.comment('nested'), level: 2, replies: undefined }, demo.comment('with-media')];

const demos: Record<string, () => ReactNode> = {
  button: () => <><ui.Button size="m" type="primary" onClick={say('on')}>on</ui.Button><ui.Button size="m" type="primary" disabled onClick={say('off')}>off</ui.Button></>,
  'icon-button': () => <><ui.IconButton icon="dots" onClick={say('on')} /><ui.IconButton icon="dots" disabled onClick={say('off')} /></>,
  'link-button': () => <ui.LinkButton href="#there">link</ui.LinkButton>,
  field: () => <ui.Field placeholder="Поиск" />,
  textarea: () => <ui.Textarea placeholder="Текст" />,
  select: () => <ui.Select placeholder="Сортировка" options={[{ value: 'new', label: 'Сначала новые' }, { value: 'old', label: 'Сначала старые' }]} onChange={(v) => said.push(v)} />,
  checkbox: () => <ui.Checkbox>Согласен</ui.Checkbox>,
  radio: () => <><ui.Radio name="g" value="1">1</ui.Radio><ui.Radio name="g" value="2">2</ui.Radio></>,
  dropdown: () => <ui.Dropdown label="23 декабря" options={[{ label: 'Сегодня' }, { label: 'Неделя' }]} onSelect={(o) => said.push(o.label)} />,
  menu: () => <ui.PopoverMenu left="40px" top="80px" options={[{ label: 'Сегодня' }, { label: 'Неделя' }]} />,
  modal: () => <Modal />,
  steps: () => <ui.ModalSteps steps={steps} />,
  alert: () => <Alerts />,
  skeleton: () => <ui.SkeletonContent />,
  author: () => <ui.Author {...demo.author('post_40_with-subsite')} />,
  reactions: () => <ui.ReactionRow reactions={demo.reactions()} />,
  'last-reaction': () => <ui.ReactionRow reactions={demo.reactions('row_own-is-last')} />,
  post: () => <ui.PostCard post={demo.post('image')} />,
  news: () => <ui.NewsWidget items={demo.news()} />,
  comments: () => <ui.CommentTree comments={thread} />,
  subsite: () => <ui.SubsiteCard subsite={demo.subsite('not-subscribed')} />,
  header: () => <><ui.Header search={search} account={demo.account()} /><div style={{ height: 3000 }} /></>,
  sidebar: () => <ui.SidebarNavigation sections={demo.sidebar('signed-out')} />,
  'tab-bar': () => <TabBar />,
  scroll: () => <ui.ScrollArea barsShown style={{ width: 200, height: 200 }}><div style={{ height: 1000 }} /></ui.ScrollArea>,
};
const name = new URLSearchParams(window.location.search).get('demo')!;
const Demo = demos[name];
createRoot(document.getElementById('root')!).render(<Demo />);
