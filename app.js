'use strict';

const DATA_PROFILE = 'data/profile.json';
const DATA_PROJECTS = 'data/projects.json';
const FALLBACK_NAME = 'Tung Nguyen';
const FALLBACK_COVER_LABEL = 'Project thumbnail';

let profile = {};
let projects = [];
let activeFilter = 'All';

const $ = (id) => document.getElementById(id);

function safeUrl(value, { relative = false } = {}) {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim();
  try {
    const parsed = new URL(trimmed, window.location.href);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      if (!relative && !/^https?:\/\//i.test(trimmed)) return '';
      return parsed.href;
    }
  } catch { /* ignore invalid URL */ }
  return '';
}

function assetUrl(value) {
  if (!value || typeof value !== 'string') return '';
  // Pages CMS is configured to save media paths relative to the repository root.
  return safeUrl(value, { relative: true });
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
}

// A small safe Markdown renderer for headings, paragraphs, lists, links and emphasis.
// Raw HTML is escaped; only ordinary HTTPS links are made clickable.
function inlineMarkdown(source) {
  let text = escapeHtml(source);
  text = text.replace(/`([^`]+)`/g, '<code>$1</code>');
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  text = text.replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, (_match, label, href) => {
    const safeHref = href.replace(/&amp;/g, '&');
    return `<a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });
  return text;
}

function markdownToHtml(markdown) {
  const lines = String(markdown || '').replace(/\r/g, '').split('\n');
  const out = [];
  let paragraph = [];
  let listItems = [];
  let quoteLines = [];
  const flushParagraph = () => {
    if (paragraph.length) out.push(`<p>${inlineMarkdown(paragraph.join(' '))}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (listItems.length) out.push(`<ul>${listItems.map((item) => `<li>${inlineMarkdown(item)}</li>`).join('')}</ul>`);
    listItems = [];
  };
  const flushQuote = () => {
    if (quoteLines.length) out.push(`<blockquote><p>${inlineMarkdown(quoteLines.join(' '))}</p></blockquote>`);
    quoteLines = [];
  };

  for (const line of lines) {
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    const bullet = line.match(/^\s*[-*+]\s+(.+)$/);
    const quote = line.match(/^>\s?(.*)$/);
    if (heading) {
      flushParagraph(); flushList(); flushQuote();
      const level = heading[1].length;
      out.push(`<h${level}>${inlineMarkdown(heading[2])}</h${level}>`);
    } else if (bullet) {
      flushParagraph(); flushQuote(); listItems.push(bullet[1]);
    } else if (quote) {
      flushParagraph(); flushList(); quoteLines.push(quote[1]);
    } else if (!line.trim()) {
      flushParagraph(); flushList(); flushQuote();
    } else {
      flushList(); flushQuote(); paragraph.push(line.trim());
    }
  }
  flushParagraph(); flushList(); flushQuote();
  return out.join('\n');
}

function youtubeEmbedUrl(value) {
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^www\./, '').replace(/^m\./, '').toLowerCase();
    let id = '';
    if (host === 'youtu.be') id = url.pathname.split('/').filter(Boolean)[0] || '';
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (url.pathname === '/watch') id = url.searchParams.get('v') || '';
      else {
        const parts = url.pathname.split('/').filter(Boolean);
        if (['embed', 'shorts', 'live'].includes(parts[0])) id = parts[1] || '';
      }
    }
    return /^[A-Za-z0-9_-]{6,20}$/.test(id)
      ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`
      : '';
  } catch { return ''; }
}

function normalizeProject(project, index) {
  return {
    ...project,
    slug: String(project.slug || `project-${index + 1}`),
    title: String(project.title || 'Untitled project'),
    category: String(project.category || 'Other'),
    thumbnail: String(project.thumbnail || ''),
    description: String(project.description || ''),
    body: String(project.body || ''),
    videos: Array.isArray(project.videos) ? project.videos.filter((item) => typeof item === 'string' && item.trim()) : [],
    behance_url: String(project.behance_url || ''),
    behance_embed_url: String(project.behance_embed_url || ''),
    published: project.published !== false,
    sort_order: Number.isFinite(Number(project.sort_order)) ? Number(project.sort_order) : 9999
  };
}

function renderProfile() {
  const p = profile || {};
  const name = p.name || FALLBACK_NAME;
  document.title = `${name} — Portfolio`;
  $('profileName').textContent = name;
  $('footerName').textContent = name;
  $('profileRole').textContent = p.role || '';
  $('profileRole').hidden = !p.role;
  $('profileLocation').textContent = p.location ? `⌖　${p.location}` : '';
  $('profileLocation').hidden = !p.location;
  $('profileAvailability').textContent = p.availability || '';
  $('profileAvailability').hidden = !p.availability;
  $('profileBio').textContent = p.bio || '';
  $('profileBio').hidden = !p.bio;

  const avatarUrl = assetUrl(p.avatar);
  if (avatarUrl) {
    $('avatarImage').src = avatarUrl;
    $('avatarImage').hidden = false;
    $('avatarInitial').hidden = true;
  } else {
    $('avatarImage').hidden = true;
    $('avatarInitial').hidden = false;
    $('avatarInitial').textContent = name.trim().charAt(0).toUpperCase() || 'T';
  }

  const bannerUrl = assetUrl(p.banner);
  $('profileBanner').style.backgroundImage = bannerUrl
    ? `url("${bannerUrl.replace(/["\\]/g, '')}")`
    : 'linear-gradient(110deg,#171b22,#4c5664 55%,#b7bdc4)';

  const links = $('profileLinks');
  links.replaceChildren();
  const socialLinks = [];
  if (p.behance) socialLinks.push({ label: 'My Behance', url: p.behance });
  if (p.email) socialLinks.push({ label: 'Contact', url: `mailto:${p.email}` });
  if (Array.isArray(p.social_links)) socialLinks.push(...p.social_links);
  for (const item of socialLinks) {
    const label = String(item.label || 'Link').trim();
    const rawUrl = String(item.url || '').trim();
    const href = rawUrl.startsWith('mailto:') ? rawUrl : safeUrl(rawUrl);
    if (!label || !href) continue;
    const link = document.createElement('a');
    link.className = 'profile-link'; link.href = href; link.textContent = `${label} ↗`;
    if (!href.startsWith('mailto:')) { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
    links.append(link);
  }
  links.hidden = !links.children.length;

  $('statProjects').textContent = String(projects.length);
  $('statAppreciations').textContent = p.appreciations || '—';
  $('statFollowers').textContent = p.followers || '—';
  $('statFollowing').textContent = p.following || '—';
  $('profileStats').hidden = p.show_stats === false;
}

function renderFilters() {
  const filterRoot = $('filters');
  const categories = [...new Set(projects.map((p) => p.category).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const all = ['All', ...categories];
  filterRoot.replaceChildren();
  for (const category of all) {
    const button = document.createElement('button');
    button.className = `filter${category === activeFilter ? ' active' : ''}`;
    button.dataset.filter = category;
    button.textContent = category === 'All' ? 'All' : category;
    filterRoot.append(button);
  }
  if (!all.includes(activeFilter)) activeFilter = 'All';
}

function visibleProjects() {
  return projects.filter((p) => p.published && (activeFilter === 'All' || p.category === activeFilter));
}

function renderProjects() {
  const visible = visibleProjects();
  $('countLabel').textContent = `${visible.length} projects`;
  const grid = $('grid');
  grid.replaceChildren();
  if (!visible.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = projects.length ? 'No published projects in this category yet.' : 'No projects have been published yet.';
    grid.append(empty);
    return;
  }

  for (const project of visible) {
    const card = document.createElement('article');
    card.className = 'project'; card.tabIndex = 0; card.setAttribute('role', 'link');
    const thumb = document.createElement('div'); thumb.className = 'thumb';
    const imageUrl = assetUrl(project.thumbnail);
    if (imageUrl) {
      const image = document.createElement('img');
      image.src = imageUrl; image.alt = project.title; image.loading = 'lazy';
      image.onerror = () => { thumb.replaceChildren(); makePlaceholder(thumb); };
      thumb.append(image);
    } else makePlaceholder(thumb);
    const title = document.createElement('div'); title.className = 'ptitle'; title.textContent = project.title;
    const meta = document.createElement('div'); meta.className = 'pmeta';
    const category = document.createElement('span'); category.textContent = project.category;
    const videoCount = document.createElement('span'); videoCount.textContent = `▶ ${project.videos.length} videos`;
    meta.append(category, videoCount);
    card.append(thumb, title, meta);
    card.addEventListener('click', () => openProject(project.slug));
    card.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openProject(project.slug); }
    });
    grid.append(card);
  }
}

function makePlaceholder(root) {
  const placeholder = document.createElement('div');
  placeholder.className = 'thumb-placeholder';
  placeholder.textContent = FALLBACK_COVER_LABEL;
  root.append(placeholder);
}

function addVideoEmbeds(videos) {
  const root = $('postVideos');
  root.replaceChildren();
  for (const videoUrl of videos || []) {
    const src = youtubeEmbedUrl(videoUrl);
    if (!src) continue;
    const wrap = document.createElement('div'); wrap.className = 'video';
    const iframe = document.createElement('iframe');
    iframe.src = src; iframe.title = 'YouTube video'; iframe.loading = 'lazy';
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    iframe.allowFullscreen = true;
    wrap.append(iframe); root.append(wrap);
  }
  root.hidden = !root.children.length;
}

function addBehance(project) {
  const root = $('behanceArea');
  root.replaceChildren();
  const embedUrl = project.behance_embed_url ? safeUrl(project.behance_embed_url) : '';
  let isBehanceEmbed = false;
  if (embedUrl) {
    try { const host = new URL(embedUrl).hostname.toLowerCase();
    isBehanceEmbed = host === 'behance.net' || host.endsWith('.behance.net'); }
    catch { isBehanceEmbed = false; }
  }
  if (isBehanceEmbed) {
    const iframe = document.createElement('iframe');
    iframe.src = embedUrl; iframe.title = `${project.title} — Behance embed`; iframe.loading = 'lazy';
    iframe.allowFullscreen = true; iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    root.append(iframe);
  }
  const directUrl = safeUrl(project.behance_url);
  if (directUrl) {
    const actions = document.createElement('div'); actions.className = 'behance-actions';
    const link = document.createElement('a'); link.className = 'btn blue'; link.href = directUrl;
    link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = 'View full project on Behance ↗';
    actions.append(link); root.append(actions);
  }
  root.hidden = !root.children.length;
}

function openProject(slug) {
  const project = projects.find((item) => item.slug === slug && item.published);
  if (!project) return;
  $('homeView').classList.remove('active');
  $('postView').classList.add('active');
  $('postCategory').textContent = project.category || 'Other';
  $('postTitle').textContent = project.title;
  $('postDescription').textContent = project.description || '';
  $('postDescription').hidden = !project.description;
  const coverUrl = assetUrl(project.thumbnail);
  if (coverUrl) { $('postCover').src = coverUrl; $('postCover').hidden = false; }
  else $('postCover').hidden = true;
  $('postBody').innerHTML = markdownToHtml(project.body || '');
  $('postBody').hidden = !project.body;
  addVideoEmbeds(project.videos);
  addBehance(project);
  if (window.location.hash !== `#project/${encodeURIComponent(project.slug)}`) {
    history.pushState(null, '', `#project/${encodeURIComponent(project.slug)}`);
  }
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function goHome({ updateHash = true } = {}) {
  $('postView').classList.remove('active');
  $('homeView').classList.add('active');
  if (updateHash && window.location.hash) history.pushState(null, '', window.location.pathname + window.location.search);
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function routeFromHash() {
  const match = window.location.hash.match(/^#project\/(.+)$/);
  if (!match) { goHome({ updateHash: false }); return; }
  let slug = '';
  try { slug = decodeURIComponent(match[1]); } catch { slug = match[1]; }
  const project = projects.find((item) => item.slug === slug && item.published);
  if (project) openProject(slug);
  else goHome({ updateHash: false });
}

async function loadJson(path) {
  const url = new URL(path, document.baseURI);
  url.searchParams.set('v', String(Date.now()));
  const response = await fetch(url.href, { cache: 'no-store' });
  if (!response.ok) throw new Error(`${path} returned HTTP ${response.status}`);
  return response.json();
}

async function boot() {
  $('year').textContent = String(new Date().getFullYear());
  $('grid').innerHTML = '<div class="loading">Loading portfolio…</div>';
  $('siteStatus').textContent = 'Loading';
  try {
    const [profileData, projectData] = await Promise.all([
      loadJson(DATA_PROFILE),
      loadJson(DATA_PROJECTS)
    ]);
    profile = profileData && typeof profileData === 'object' ? profileData : {};
    projects = Array.isArray(projectData)
      ? projectData.map(normalizeProject).filter((item) => item.published)
      : [];
    projects.sort((a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title));
    renderProfile();
    renderFilters();
    renderProjects();
    $('siteStatus').textContent = 'Portfolio';
    routeFromHash();
  } catch (error) {
    console.error('Portfolio data could not be loaded:', error);
    $('siteStatus').textContent = 'Content unavailable';
    $('grid').innerHTML = '<div class="error">Không thể tải dữ liệu portfolio. Hãy kiểm tra các file data/profile.json và data/projects.json trong repository.</div>';
    $('countLabel').textContent = 'Unable to load';
  }
}

$('brandHome').addEventListener('click', (event) => { event.preventDefault(); goHome(); });
$('backBtn').addEventListener('click', (event) => { event.preventDefault(); goHome(); });
$('filters').addEventListener('click', (event) => {
  const button = event.target.closest('.filter');
  if (!button) return;
  activeFilter = button.dataset.filter;
  renderFilters();
  renderProjects();
});
window.addEventListener('hashchange', routeFromHash);
window.addEventListener('popstate', routeFromHash);
boot();
