'use strict';

const DATA_FILES = {
  title: 'data/title.json',
  brand: 'data/brand.json',
  info: 'data/info.json',
  portfolio: 'data/portfolio.json'
};
const THUMB_WIDTH = 808;
const THUMB_HEIGHT = 632;

let titleData = {};
let brandData = {};
let infoData = {};
let portfolio = [];
let activeFilter = 'All';

const $ = id => document.getElementById(id);

function safeUrl(v, relative = false) {
  if (typeof v !== 'string' || !v.trim()) return '';
  try {
    const u = new URL(v, location.href);
    if (!['https:', 'http:'].includes(u.protocol)) return '';
    if (!relative && !/^https?:\/\//i.test(v)) return '';
    return u.href;
  } catch {
    return '';
  }
}

function asset(v) {
  return safeUrl(v, true);
}

function esc(s = '') {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function inlineMd(s) {
  return esc(s)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
}

function md(s) {
  return String(s || '')
    .split(/\n\s*\n/)
    .map(p => {
      const h = p.match(/^(#{1,3})\s+(.+)$/);
      if (h) return `<h${h[1].length}>${inlineMd(h[2])}</h${h[1].length}>`;
      if (/^[-*+]\s/m.test(p)) {
        return '<ul>' + p.split('\n').filter(x => /^[-*+]\s/.test(x)).map(x => `<li>${inlineMd(x.replace(/^[-*+]\s/, ''))}</li>`).join('') + '</ul>';
      }
      return `<p>${inlineMd(p.replace(/\n/g, ' '))}</p>`;
    })
    .join('');
}

function yt(v) {
  try {
    const u = new URL(v);
    const h = u.hostname.replace(/^www\./, '');
    let id = h === 'youtu.be' ? u.pathname.split('/')[1] : u.searchParams.get('v');
    if (!id) {
      const a = u.pathname.split('/').filter(Boolean);
      if (['embed', 'shorts', 'live'].includes(a[0])) id = a[1];
    }
    return /^[\w-]{6,20}$/.test(id || '') ? `https://www.youtube-nocookie.com/embed/${id}` : '';
  } catch {
    return '';
  }
}

function getPublishedProjects() {
  return portfolio.filter(p => p && p.published !== false);
}

function getHomeTitle() {
  return titleData.page_title || brandData.brand_name || infoData.name || 'Portfolio';
}

function renderTitle() {
  const t = titleData || {};
  document.title = getHomeTitle();
  const metaDesc = $('metaDescription') || document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute('content', t.meta_description || '');
  const status = t.site_status || '';
  $('siteStatus').textContent = status;
  $('siteStatus').hidden = !status;
  $('projectsHeading').textContent = t.projects_heading || 'Projects';
}

function renderBrand() {
  const b = brandData || {};
  const label = b.brand_name || '';
  const logo = asset(b.brand_logo);
  const brandEl = $('brandHome');
  brandEl.replaceChildren();
  if (logo) {
    const img = document.createElement('img');
    img.className = 'brand-logo';
    img.src = logo;
    img.alt = label || 'Brand logo';
    brandEl.append(img);
  }
  if (label) {
    brandEl.append(document.createTextNode(label));
  }
  $('footerName').textContent = b.footer_name || infoData.name || label;
}

function renderInfo() {
  const p = infoData || {};
  const n = p.name || '';
  $('profileName').textContent = n;
  $('profileName').hidden = !n;
  $('profileRole').textContent = p.role || '';
  $('profileRole').hidden = !p.role;
  $('profileLocation').textContent = p.location || '';
  $('profileLocation').hidden = !p.location;
  $('profileAvailability').textContent = p.availability || '';
  $('profileAvailability').hidden = !p.availability;
  $('profileBio').textContent = p.bio || '';
  $('profileBio').hidden = !p.bio;

  const av = asset(p.avatar);
  $('avatarImage').hidden = !av;
  if (av) {
    $('avatarImage').src = av;
    $('avatarImage').alt = n || 'Profile avatar';
    $('avatarInitial').hidden = true;
  } else {
    $('avatarInitial').textContent = n ? n.charAt(0).toUpperCase() : '';
    $('avatarInitial').hidden = !n;
  }

  const ban = asset(p.banner);
  $('profileBanner').style.backgroundImage = ban ? `url(${JSON.stringify(ban)})` : '';

  const links = [];
  if (p.behance) links.push({ label: 'My Behance', url: p.behance });
  if (p.email) links.push({ label: 'Contact', url: 'mailto:' + p.email });
  if (Array.isArray(p.social_links)) links.push(...p.social_links);

  $('profileLinks').replaceChildren();
  links.forEach(x => {
    const href = String(x.url || '').startsWith('mailto:') ? x.url : safeUrl(x.url);
    if (!href) return;
    const a = document.createElement('a');
    a.className = 'profile-link';
    a.href = href;
    a.textContent = (x.label || 'Link') + ' ↗';
    if (!href.startsWith('mailto:')) {
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    }
    $('profileLinks').append(a);
  });
  $('profileLinks').hidden = !links.length;

  $('statProjects').textContent = getPublishedProjects().length;
  $('statAppreciations').textContent = p.appreciations || '—';
  $('statFollowers').textContent = p.followers || '—';
  $('statFollowing').textContent = p.following || '—';
  $('profileStats').hidden = p.show_stats === false;
}

function renderFilters() {
  const published = getPublishedProjects();
  const cats = ['All', ...new Set(published.map(p => p.category || 'Other'))];
  if (!cats.includes(activeFilter)) activeFilter = 'All';
  $('filters').replaceChildren();
  cats.forEach(c => {
    const b = document.createElement('button');
    b.className = 'filter' + (c === activeFilter ? ' active' : '');
    b.textContent = c;
    b.dataset.filter = c;
    $('filters').append(b);
  });
}

function renderProjects() {
  const published = getPublishedProjects();
  const items = published.filter(p => activeFilter === 'All' || (p.category || 'Other') === activeFilter);
  $('countLabel').textContent = items.length + (items.length === 1 ? ' project' : ' projects');
  $('grid').replaceChildren();
  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'No projects yet.';
    $('grid').append(empty);
    return;
  }
  items.forEach(p => {
    const card = document.createElement('article');
    card.className = 'project';
    card.tabIndex = 0;
    card.setAttribute('role', 'link');

    const t = document.createElement('div');
    t.className = 'thumb';
    const src = asset(p.thumbnail);
    if (src) {
      const im = document.createElement('img');
      im.src = src;
      im.alt = p.title || '';
      im.width = THUMB_WIDTH;
      im.height = THUMB_HEIGHT;
      im.loading = 'lazy';
      t.append(im);
    } else {
      t.className += ' thumb-placeholder';
      t.textContent = 'Project thumbnail';
    }

    const title = document.createElement('div');
    title.className = 'ptitle';
    title.textContent = p.title || '';

    const meta = document.createElement('div');
    meta.className = 'pmeta';
    meta.textContent = p.category || 'Other';

    card.append(t, title, meta);
    card.onclick = () => openProject(p.slug);
    card.onkeydown = e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openProject(p.slug);
      }
    };
    $('grid').append(card);
  });
}

function renderSections(sections = []) {
  const root = $('caseStudySections');
  root.replaceChildren();
  sections.forEach(s => {
    const type = s.type || 'text';
    const el = document.createElement('section');
    el.className = 'case-section';
    if (type === 'image') {
      const src = asset(s.image);
      if (!src) return;
      const fig = document.createElement('figure');
      const im = document.createElement('img');
      im.src = src;
      im.alt = s.alt || s.caption || '';
      im.loading = 'lazy';
      fig.append(im);
      if (s.caption) {
        const cap = document.createElement('figcaption');
        cap.textContent = s.caption;
        fig.append(cap);
      }
      el.append(fig);
    } else if (type === 'video') {
      const src = yt(s.video_url || '');
      if (!src) return;
      const wrap = document.createElement('div');
      wrap.className = 'case-section-video';
      const f = document.createElement('iframe');
      f.src = src;
      f.loading = 'lazy';
      f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      f.allowFullscreen = true;
      wrap.append(f);
      el.append(wrap);
    } else {
      el.className += ' case-section-text';
      if (s.heading) {
        const h = document.createElement('h2');
        h.textContent = s.heading;
        el.append(h);
      }
      const p = document.createElement('p');
      p.textContent = s.text || '';
      el.append(p);
    }
    root.append(el);
  });
  root.hidden = !root.children.length;
}

function renderVideos(videos = []) {
  const root = $('postVideos');
  root.replaceChildren();
  videos.forEach(v => {
    const src = yt(v);
    if (!src) return;
    const wrap = document.createElement('div');
    wrap.className = 'video';
    const f = document.createElement('iframe');
    f.src = src;
    f.loading = 'lazy';
    f.allowFullscreen = true;
    f.allow = 'autoplay; encrypted-media; picture-in-picture';
    wrap.append(f);
    root.append(wrap);
  });
  root.hidden = !root.children.length;
}

function openProject(slug) {
  const p = getPublishedProjects().find(x => x.slug === slug);
  if (!p) return;
  $('homeView').classList.remove('active');
  $('postView').classList.add('active');
  $('postCategory').textContent = p.category || '';
  $('postTitle').textContent = p.title || '';
  $('postDescription').textContent = p.description || '';
  $('postDescription').hidden = !p.description;

  const c = asset(p.thumbnail);
  $('postCover').hidden = !c;
  if (c) {
    $('postCover').src = c;
    $('postCover').alt = p.title || '';
    $('postCover').width = THUMB_WIDTH;
    $('postCover').height = THUMB_HEIGHT;
  }

  $('postBody').innerHTML = md(p.body || '');
  $('postBody').hidden = !p.body;
  renderSections(p.sections || []);
  renderVideos(p.videos || []);

  const sep = titleData.project_title_separator ?? ' — ';
  document.title = p.title ? `${p.title}${sep}${getHomeTitle()}` : getHomeTitle();

  const hash = '#project/' + encodeURIComponent(slug);
  if (location.hash !== hash) history.pushState(null, '', hash);
  scrollTo(0, 0);
}

function home(update = true) {
  $('postView').classList.remove('active');
  $('homeView').classList.add('active');
  document.title = getHomeTitle();
  if (update && location.hash) history.pushState(null, '', location.pathname + location.search);
  scrollTo(0, 0);
}

function route() {
  const m = location.hash.match(/^#project\/(.+)$/);
  if (!m) {
    home(false);
    return;
  }
  let slug;
  try {
    slug = decodeURIComponent(m[1]);
  } catch {
    slug = m[1];
  }
  openProject(slug);
}

async function getJson(path) {
  const u = new URL(path, document.baseURI);
  u.searchParams.set('v', Date.now());
  const r = await fetch(u, { cache: 'no-store' });
  if (!r.ok) throw Error(path + ' ' + r.status);
  return r.json();
}

async function boot() {
  $('year').textContent = new Date().getFullYear();

  const results = await Promise.allSettled([
    getJson(DATA_FILES.title),
    getJson(DATA_FILES.brand),
    getJson(DATA_FILES.info),
    getJson(DATA_FILES.portfolio)
  ]);

  const keys = ['title', 'brand', 'info', 'portfolio'];
  results.forEach((res, idx) => {
    if (res.status === 'rejected') {
      console.error(`Failed to load ${DATA_FILES[keys[idx]]}:`, res.reason);
    }
  });

  if (results[0].status === 'fulfilled' && results[0].value && typeof results[0].value === 'object') {
    titleData = results[0].value;
  }
  if (results[1].status === 'fulfilled' && results[1].value && typeof results[1].value === 'object') {
    brandData = results[1].value;
  }
  if (results[2].status === 'fulfilled' && results[2].value && typeof results[2].value === 'object') {
    infoData = results[2].value;
  }

  renderTitle();
  renderBrand();

  if (results[3].status === 'fulfilled' && Array.isArray(results[3].value)) {
    portfolio = results[3].value.slice().sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999));
    renderInfo();
    renderFilters();
    renderProjects();
    route();
  } else {
    renderInfo();
    $('countLabel').textContent = '0 projects';
    const err = document.createElement('div');
    err.className = 'error';
    err.textContent = 'Unable to load portfolio data. Check data/portfolio.json.';
    $('grid').replaceChildren(err);
  }
}

$('brandHome').onclick = e => {
  e.preventDefault();
  home();
};
$('backBtn').onclick = e => {
  e.preventDefault();
  home();
};
$('filters').onclick = e => {
  const b = e.target.closest('[data-filter]');
  if (!b) return;
  activeFilter = b.dataset.filter;
  renderFilters();
  renderProjects();
};
addEventListener('hashchange', route);
addEventListener('popstate', route);
boot();
