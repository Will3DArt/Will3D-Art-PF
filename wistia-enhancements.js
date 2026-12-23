/* Wistia helpers for Will3D-Art-PF.
 * - Uses a public Wistia Share Link to retrieve its thumbnail through oEmbed.
 * - Applies per-embed autoplay/mute switches to Wistia iframe URLs.
 */
(() => {
  'use strict';
  const DATA_URL = 'data/case_studies.json';
  const oembedCache = new Map();
  let projectsPromise;

  function currentSlug() {
    const match = location.hash.match(/^#project\/([^/?#]+)/i);
    return match ? decodeURIComponent(match[1]) : '';
  }

  function loadProjects() {
    if (!projectsPromise) {
      projectsPromise = fetch(DATA_URL, { cache: 'no-cache' })
        .then(r => { if (!r.ok) throw new Error(`Project data HTTP ${r.status}`); return r.json(); })
        .catch(err => { console.warn('[Wistia] Cannot load project data:', err); return []; });
    }
    return projectsPromise;
  }

  function getOembed(url) {
    if (!oembedCache.has(url)) {
      const endpoint = `https://fast.wistia.com/oembed?url=${encodeURIComponent(url)}`;
      oembedCache.set(url, fetch(endpoint).then(r => {
        if (!r.ok) throw new Error(`Wistia oEmbed HTTP ${r.status}`);
        return r.json();
      }));
    }
    return oembedCache.get(url);
  }

  async function refreshThumbnails() {
    const projects = await loadProjects();
    for (const project of projects) {
      const shareUrl = String(project.wistia_thumbnail_url || '').trim();
      if (!shareUrl || !/^https?:\/\//i.test(shareUrl)) continue;
      try {
        const meta = await getOembed(shareUrl);
        if (!meta.thumbnail_url) continue;
        const cards = [...document.querySelectorAll('.project')];
        const card = cards.find(el => el.querySelector('.ptitle')?.textContent.trim() === String(project.title || '').trim());
        if (!card) continue;
        const thumb = card.querySelector('.thumb');
        if (!thumb) continue;
        let img = thumb.querySelector('img');
        if (!img) {
          thumb.classList.remove('thumb-placeholder');
          thumb.textContent = '';
          img = document.createElement('img');
          img.width = 808;
          img.height = 632;
          img.loading = 'lazy';
          img.alt = project.title || '';
          thumb.prepend(img);
        }
        img.src = meta.thumbnail_url;
      } catch (err) {
        console.warn(`[Wistia] Thumbnail unavailable for ${project.title}:`, err);
      }
    }
  }

  function setWistiaOptions(frame, block) {
    try {
      const url = new URL(frame.src);
      if (!/(^|\.)wistia\.(net|com)$/i.test(url.hostname) || !/\/embed\/iframe\//i.test(url.pathname)) return;
      // Only add a parameter when its switch is enabled; false leaves Wistia's
      // saved player behavior untouched.
      if (block.embed_autoplay === true) url.searchParams.set('autoPlay', 'true');
      else url.searchParams.delete('autoPlay');
      if (block.embed_muted === true) url.searchParams.set('muted', 'true');
      else url.searchParams.delete('muted');
      if (frame.src !== url.href) frame.src = url.href;
    } catch (_) { /* Ignore non-Wistia iframe URLs. */ }
  }

  async function refreshEmbedOptions() {
    const slug = currentSlug();
    if (!slug) return;
    const projects = await loadProjects();
    if (currentSlug() !== slug) return;
    const project = projects.find(p => p.slug === slug);
    if (!project || !Array.isArray(project.sections)) return;
    const blocks = project.sections.filter(b => (b.type || b._block) === 'embed');
    const frames = [...document.querySelectorAll('#caseStudySections iframe')];
    let frameIndex = 0;
    for (const block of blocks) {
      const raw = String(block.embed_url || '').trim();
      if (!raw) continue;
      // Current case-study embed renderer creates one iframe per valid embed block.
      const frame = frames[frameIndex++];
      if (frame) setWistiaOptions(frame, block);
    }
  }

  function run() {
    refreshThumbnails();
    refreshEmbedOptions();
  }

  const observer = new MutationObserver(() => {
    refreshThumbnails();
    refreshEmbedOptions();
  });
  document.addEventListener('DOMContentLoaded', () => {
    const grid = document.getElementById('grid');
    const sections = document.getElementById('caseStudySections');
    if (grid) observer.observe(grid, { childList: true, subtree: true });
    if (sections) observer.observe(sections, { childList: true, subtree: true });
    run();
  }, { once: true });
  window.addEventListener('hashchange', () => setTimeout(run, 80));
})();
