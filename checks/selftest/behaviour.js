// What the site's scripts do, for the stand-in build of original.mjs. Movements are replayed from baseline/motion/actions.json.
// Runs in the page. `site`: the recorded actions at this width. `parts`: recorded markup of what opens.
(({ site, parts }) => {
  const make = (html) => { const t = document.createElement('template'); t.innerHTML = html; return t.content.firstElementChild; };
  const at = (root, on) => (on === ':root' ? root : root?.querySelector(`:scope${on.slice(5)}`));
  /** Replays recorded movements on whichever of the roots has the element. Calls back when the longest is over. */
  const play = (roots, moves, then) => {
    const all = moves.flatMap((m) => { const e = roots.map((r) => at(r, m.on)).find(Boolean); return e ? [e.animate({ [m.property]: m.frames.map((f) => f[1]), offset: m.frames.map((f) => f[0]), easing: m.frames.map((f) => (f[2] === 'end' ? 'linear' : f[2])) }, { duration: m.ms, delay: m.delay })] : []; });
    if (then) Promise.allSettled(all.map((a) => a.finished)).then(then);
  };
  const pick = (name) => site[name]?.[innerWidth] ?? Object.values(site[name] ?? {})[0];

  // Ripple
  addEventListener('pointerdown', (e) => {
    const host = e.target.closest?.('[data-ripple]'); if (!host) return;
    const b = host.getBoundingClientRect(); const size = 2 * Math.max(b.width, b.height); const centre = host.dataset.ripple === 'center';
    const s = make('<span class="ripple-effect"></span>');
    s.style.cssText = `left:${centre ? b.width / 2 : e.clientX - b.x}px;top:${centre ? b.height / 2 : e.clientY - b.y}px;width:${size}px;height:${size}px`;
    s.addEventListener('animationend', () => s.remove(), { once: true }); host.append(s);
  });
  // Tab bar
  addEventListener('pointerdown', (e) => {
    const item = e.target.closest?.('.tabbar__item'); if (!item) return;
    item.parentElement.classList.add('tabbar--animating'); item.classList.add('tabbar__item--animating');
    item.parentElement.addEventListener('animationend', (x) => { if (x.target.matches('.tabbar')) x.target.classList.remove('tabbar--animating'); if (x.target.matches('.tabbar__icon')) item.classList.remove('tabbar__item--animating'); });
  });
  // Scroll bars
  addEventListener('pointermove', (e) => {
    for (const bar of document.querySelectorAll('.os-scrollbar-auto-hide.os-scrollbar-visible')) {
      if (!bar.parentElement.contains(e.target)) continue;
      bar.classList.remove('os-scrollbar-auto-hide-hidden'); clearTimeout(bar.wait);
      bar.wait = setTimeout(() => bar.classList.add('os-scrollbar-auto-hide-hidden'), 1100);
    }
  });

  // Menus
  let menu = null;
  const close = () => { const m = menu; menu = null; if (!m) return; play([m.surface, m.button], m.site.outside.moves, () => m.surface.remove()); };
  const open = (button, name, surface, parent) => { menu = { button, surface, site: pick(name) }; parent.append(surface); play([surface, button], menu.site.opens.moves); };
  /** The recorded list with other options in it. */
  const list = (texts, selected) => {
    const p = make(parts.menu); p.style.cssText = `position:fixed;left:${Math.min(370, innerWidth - 300)}px;top:114px;z-index:1000`; const options = [...p.querySelectorAll('.context-list-option')]; const chosen = options.find((o) => o.matches('.context-list-option--selected')); const plain = options.find((o) => o !== chosen);
    const say = (o, t) => { const walk = document.createTreeWalker(o, NodeFilter.SHOW_TEXT); for (let n; (n = walk.nextNode());) if (n.data.trim()) { n.data = t; return o; } return o; };
    const holder = plain.parentElement; const made = texts.map((t) => say((t === selected ? chosen : plain).cloneNode(true), t)); for (const o of made) o.removeAttribute('href'); holder.replaceChildren(...made); return p;
  };
  addEventListener('click', (e) => {
    const hit = (s) => e.target.closest?.(s);
    if (menu && !menu.surface.contains(e.target)) return close();
    if (hit('.bell__button')) return open(hit('.bell__button'), 'notifications, menu', make(parts.notifications), hit('.bell__button').parentElement);
    if (hit('.account-button__inner')) return open(hit('.account-button__inner'), 'account menu, menu', make(parts.account), hit('.account-button__inner').parentElement);
    const button = hit('.dropdown__label') ?? hit('.icon-button:has(.icon--sort)');
    if (button) {
      const words = button.textContent.trim();
      const name = button.closest('.comments-header') ? 'comment sorting, menu' : button.closest('.dropdown__label') ? 'feed period, menu' : innerWidth === 1440 ? 'topic sorting icon, menu' : 'feed sorting icon, menu';
      const { texts, selected } = pick(name).opens; const day = (t) => (name.startsWith('feed') && t === texts[0] ? words || '23 декабря' : t);
      return open(button, name, list(texts.map(day), day(selected[0])), document.body);
    }
    // An option shrinks as it is chosen
    const option = hit('.context-list-option:not([href])');
    if (option) { const { moves } = pick('menu option, chosen'); play([option], moves.map((m) => ({ ...m, on: ':root' }))); if (option.textContent.trim() === 'Отписаться') { controls().replaceChild(make(parts.subscribe), controls().firstElementChild); close(); } return; }
    // Sections of the sidebar
    const head = hit('.aside--left button[aria-expanded]');
    if (head) {
      const s = pick('sidebar section, folding'); const box = head.parentElement; const isOpen = head.getAttribute('aria-expanded') === 'true';
      head.setAttribute('aria-expanded', String(!isOpen));
      if (isOpen) { head.list = box.children[1]; play([box], s.fold, () => head.list.remove()); } else { box.append(head.list); play([box], s.unfold); }
      return;
    }
    // Modal
    if (hit('.modal-overlay') && !hit('.modal-window')) return hit('.modal-overlay').remove();
    const plan = hit('.promotable-option');
    if (plan) { const all = [...plan.parentElement.querySelectorAll('.promotable-option')]; const buy = [...document.querySelectorAll('.modal-window .button--size-xl')][0]; const said = pick('plan, chosen'); const walk = document.createTreeWalker(buy, NodeFilter.SHOW_TEXT); for (let n; (n = walk.nextNode());) if (n.data.trim()) n.data = all.indexOf(plan) ? said.month : said.year; return; }
    // Subscription
    if (controls()?.contains(e.target)) {
      if (hit('.button--type-primary')) return controls().replaceChild(make(parts.bell), controls().firstElementChild);
      if (hit('button') === controls().lastElementChild) { const s = pick('subscription'); menu = null; const surface = list(controls().querySelector('.subscribe-bell') ? s.menuWhenSubscribed : s.menuWhenNotSubscribed); menu = { button: hit('button'), surface, site: pick('feed sorting icon, menu') }; document.body.append(surface); }
      return;
    }
    // Reactions: one per reader
    const item = hit('.reactions-row__variable .reaction-item');
    if (item) {
      const own = item.parentElement.querySelector('.reaction-item--active');
      if (own) add(own, -1);
      if (own !== item) add(item, 1);
    }
  });
  const controls = () => document.querySelector('.subsite-header-controls__inner');
  const digits = (e) => e.querySelector(':scope > span');
  const add = (e, by) => {
    const n = +[...digits(e).children].map((d) => d.firstElementChild.textContent).join('') + by; const one = digits(e).firstElementChild;
    if (!n) return e.remove();
    digits(e).replaceChildren(...String(n).split('').map((c) => { const d = one.cloneNode(true); for (const x of d.children) x.textContent = c; return d; }));
    e.classList.toggle('reaction-item--active', by > 0);
  };
})
