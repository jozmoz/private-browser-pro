'use strict';

function destination(input) {
  const q = input.trim();
  if (!q) return '';
  const explicit = /^https?:\/\//i.test(q);
  const hostname = /^(?:localhost|(?:[a-z0-9-]+\.)+[a-z]{2,63}|(?:\d{1,3}\.){3}\d{1,3})(?::\d+)?(?:[/?#]|$)/i;
  if (explicit || hostname.test(q)) {
    try {
      const url = new URL(explicit ? q : 'https://' + q);
      if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
    } catch {
      // Incomplete addresses are handled as search terms.
    }
  }
  return 'https://www.google.com/search?q=' + encodeURIComponent(q);
}

if (typeof module !== 'undefined') module.exports = { destination };
else initNewTab();

function initNewTab() {
  const $ = id => document.getElementById(id);
  const fa = document.documentElement.lang === 'fa';
  const labels = {
    details: ['Profile details', 'جزئیات پروفایل'],
    session: ['Storage', 'ذخیره‌سازی'],
    persistent: ['Persistent', 'پایدار'],
    ephemeral: ['Incognito (ephemeral)', 'خصوصی (موقت)'],
    platform: ['Operating system', 'سیستم عامل'],
    memory: ['CPU cores and memory', 'هسته‌های پردازنده و حافظه'],
    gpu: ['Graphics', 'گرافیک'],
    timezone: ['Local time and zone', 'ساعت و منطقه زمانی'],
    tabs: ['Open tabs', 'تب‌های باز'],
    toggle: ['Toggle tab sidebar', 'نمایش یا پنهان کردن نوار تب‌ها'],
    search: ['Search the web or enter an address', 'جست‌وجو در وب یا وارد کردن نشانی'],
    go: ['Go', 'برو'],
    create: ['New tab', 'تب جدید'],
    tab: ['Tab', 'تب'],
    pin: ['Pin', 'سنجاق کردن'],
    unpin: ['Unpin', 'برداشتن سنجاق'],
    close: ['Close', 'بستن'],
    names: ['Allow tab titles', 'اجازه نمایش عنوان تب‌ها'],
    access: ['Allow access to tab titles and addresses in this profile', 'اجازه دسترسی به عنوان و نشانی تب‌های این پروفایل'],
    error: ['Could not update tabs. Try again.', 'به‌روزرسانی تب‌ها انجام نشد. دوباره تلاش کنید.']
  };
  const t = key => labels[key][fa ? 1 : 0];
  const number = n => n.toLocaleString(fa ? 'fa' : 'en');
  function describe(node, title) {
    node.title = title;
    node.setAttribute('aria-label', title);
  }
  document.querySelectorAll('[data-label]').forEach(node => { node.textContent = t(node.dataset.label); });
  for (const id of ['toggle', 'create', 'go']) describe($(id), t(id));
  $('names').title = t('access');
  $('mode').textContent = t(document.body.dataset.mode);
  $('searchInp').placeholder = t('search');
  $('searchInp').setAttribute('aria-label', t('search'));
  $('searchForm').addEventListener('submit', event => {
    event.preventDefault();
    const target = destination($('searchInp').value);
    if (target) location.assign(target);
  });

  const zone = document.body.dataset.tz;
  const locale = fa ? 'fa-IR' : 'en-US';
  function formatter(options) {
    try { return new Intl.DateTimeFormat(locale, { ...options, timeZone: zone }); }
    catch { return new Intl.DateTimeFormat(locale, options); }
  }
  const time = formatter({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const date = formatter({ weekday: 'long', month: 'long', day: 'numeric' });
  const seconds = formatter({ timeStyle: 'medium' });
  function tick() {
    const now = new Date();
    $('clock').textContent = time.format(now);
    $('date').textContent = date.format(now);
    $('specClock').textContent = seconds.format(now) + (zone ? ' · ' + zone : '');
  }
  tick();
  setInterval(tick, 1000);

  const rail = $('rail');
  const compact = matchMedia('(max-width: 860px)');
  const tabs = globalThis.chrome?.tabs;
  function showRail(open) {
    rail.hidden = !open;
    $('toggle').setAttribute('aria-expanded', String(open));
  }
  document.addEventListener('click', event => {
    if (!$('profile').contains(event.target)) $('profile').open = false;
    if (compact.matches && !rail.contains(event.target) && !$('toggle').contains(event.target)) showRail(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if ($('profile').open) {
      $('profile').open = false;
      $('profile').querySelector('summary').focus();
    } else if (!rail.hidden && (compact.matches || rail.contains(event.target))) {
      showRail(false);
      $('toggle').focus();
    }
  });
  if (!tabs?.query) {
    $('toggle').hidden = true;
    return;
  }
  $('toggle').addEventListener('click', () => showRail(rail.hidden));
  compact.addEventListener('change', () => showRail(!compact.matches));
  showRail(!compact.matches);

  const list = $('tabList');
  let version = 0;
  function failed() { $('error').textContent = t('error'); }
  async function refresh() {
    const request = ++version;
    try {
      const [items, current] = await Promise.all([tabs.query({ currentWindow: true }), tabs.getCurrent()]);
      if (request !== version) return;
      const focused = document.activeElement;
      const previous = focused.closest('.row');
      const fragment = document.createDocumentFragment();
      let restore;
      for (const tab of items) {
        const row = $('tabRow').content.firstElementChild.cloneNode(true);
        const name = tab.title || (tab.id === current?.id ? t('create') : t('tab') + ' ' + number(tab.index + 1));
        row.dataset.id = String(tab.id);
        row.querySelector('.number').textContent = number(tab.index + 1);
        row.querySelector('bdi').textContent = name;
        row.querySelector('.switch').title = name;
        if (tab.active) row.querySelector('.switch').setAttribute('aria-current', 'page');
        const pin = row.querySelector('.pin');
        pin.setAttribute('aria-pressed', String(tab.pinned));
        describe(pin, t(tab.pinned ? 'unpin' : 'pin') + ' ' + name);
        describe(row.querySelector('.close'), t('close') + ' ' + name);
        if (previous?.dataset.id === row.dataset.id) restore = row.querySelector('.' + focused.className);
        fragment.append(row);
      }
      $('count').textContent = number(items.length);
      list.replaceChildren(fragment);
      if (previous) (restore || $('create')).focus();
      else if (request === 1) list.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
      $('error').textContent = '';
    } catch { failed(); }
  }
  $('create').addEventListener('click', () => tabs.create({}).catch(failed));
  list.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button) return;
    const id = Number(button.closest('.row').dataset.id);
    try {
      if (button.classList.contains('close')) await tabs.remove(id);
      else if (button.classList.contains('pin')) await tabs.update(id, { pinned: button.getAttribute('aria-pressed') !== 'true' });
      else await tabs.update(id, { active: true });
    } catch { failed(); }
  });

  const access = { permissions: ['tabs'] };
  if (chrome.permissions?.request) {
    chrome.permissions.contains(access).then(allowed => { $('names').hidden = allowed; }).catch(failed);
    $('names').addEventListener('click', async () => {
      try {
        if (await chrome.permissions.request(access)) {
          $('names').hidden = true;
          await refresh();
        }
      } catch { failed(); }
    });
  }
  for (const event of [tabs.onActivated, tabs.onCreated, tabs.onRemoved, tabs.onMoved, tabs.onAttached, tabs.onDetached]) {
    event.addListener(refresh);
  }
  tabs.onUpdated.addListener((id, change) => {
    if ('title' in change || 'pinned' in change || change.status === 'complete') refresh();
  });
  refresh();
}
