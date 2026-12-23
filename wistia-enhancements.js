/* Wistia integration hotfix for Will3D-Art-PF.
 * - Resolves public Wistia Share Links to thumbnail_url through Wistia oEmbed JSONP.
 * - Keeps the local uploaded thumbnail as a fallback when oEmbed is unavailable.
 * - Applies CMS autoplay/mute switches to Wistia, YouTube and Vimeo iframe blocks.
 */
(() => {
  'use strict';

  const DATA_URL = new URL('data/case_studies.json', document.baseURI).href;
  const oembedCache = new Map();
  const warned = new Set();
  let projectsPromise = null;
  let callbackId = 0;
  let refreshPending = false;
  let playbackPending = false;

  function normalizeWistiaUrl(value) {
    let raw = String(value || '').trim();
    if (!raw) return '';
    if (raw.startsWith('//')) raw = `https:${raw}`;
    else if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;
    try {
      const url = new URL(raw);
      const host = url.hostname.toLowerCase();
      const supportedHost = host === 'wi.st' || host.endsWith('.wi.st') ||
        host === 'wistia.com' || host.endsWith('.wistia.com') ||
        host === 'wistia.net' || host.endsWith('.wistia.net');
      const supportedPath = /^\/(?:s|medias|m|embed|live)\//i.test(url.pathname);
      if (!supportedHost || !supportedPath) return '';
      url.hash = '';
      return url.href;
    } catch (_) {
      return '';
    }
  }

  function loadProjects() {
    if (!projectsPromise) {
      const url = new URL(DATA_URL);
      url.searchParams.set('v', String(Date.now()));
      projectsPromise = fetch(url.href, { cache: 'no-store' })
        .then(response => {
          if (!response.ok) throw new Error(`case_studies.json HTTP ${response.status}`);
          return response.json();
        })
        .then(data => Array.isArray(data) ? data : [])
        .catch(error => {
          console.warn('[Wistia] Could not load case study metadata:', error);
          return [];
        });
    }
    return projectsPromise;
  }

  function requestOEmbed(shareUrl) {
    if (oembedCache.has(shareUrl)) return oembedCache.get(shareUrl);

    const promise = new Promise((resolve, reject) => {
      const callbackName = `will3dWistiaOembed${++callbackId}`;
      const script = document.createElement('script');
      let finished = false;
      let timeout = 0;

      const cleanup = () => {
        window.clearTimeout(timeout);
        script.remove();
        try { delete window[callbackName]; } catch (_) { window[callbackName] = undefined; }
      };
      const finish = (error, data) => {
        if (finished) return;
        finished = true;
        cleanup();
        if (error) reject(error);
        else resolve(data);
      };

      window[callbackName] = data => {
        if (!data || typeof data.thumbnail_url !== 'string' || !data.thumbnail_url) {
          finish(new Error('Wistia oEmbed returned no thumbnail. The /s/ link may be locked/private.'));
          return;
        }
        finish(null, data);
      };

      const endpoint = new URL('https://fast.wistia.com/oembed');
      endpoint.searchParams.set('url', shareUrl);
      endpoint.searchParams.set('format', 'json');
      endpoint.searchParams.set('callback', callbackName);
      script.async = true;
      script.src = endpoint.href;
      script.onerror = () => finish(new Error('Wistia oEmbed request failed to load.'));
      timeout = window.setTimeout(() => finish(new Error('Wistia oEmbed request timed out.')), 15000);
      document.head.append(script);
    });

    oembedCache.set(shareUrl, promise);
    return promise;
  }

  function preloadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Thumbnail image could not be loaded.'));
      image.src = src;
    });
  }

  function findProjectCard(project) {
    const cards = [...document.querySelectorAll('#grid .project')];
    const expectedTitle = String(project.title || '').trim();
    return cards.find(card => card.querySelector('.ptitle')?.textContent.trim() === expectedTitle) || null;
  }

  function setCardThumbnail(card, project, imageUrl) {
    const thumb = card.querySelector('.thumb');
    if (!thumb) return;
    if (thumb.dataset.wistiaThumb === imageUrl) return;

    let image = thumb.querySelector('img');
    if (!image) {
      thumb.classList.remove('thumb-placeholder');
      thumb.querySelector('.thumb-placeholder-text')?.remove();
      [...thumb.childNodes].forEach(node => {
        if (node.nodeType === Node.TEXT_NODE && /Project thumbnail/i.test(node.textContent || '')) node.remove();
      });
      image = document.createElement('img');
      image.width = 808;
      image.height = 632;
      image.loading = 'lazy';
      image.decoding = 'async';
      image.alt = project.title || '';
      thumb.prepend(image);
    }
    thumb.classList.remove('thumb-placeholder');
    image.src = imageUrl;
    image.alt = project.title || '';
    thumb.dataset.wistiaThumb = imageUrl;
  }

  async function refreshWistiaThumbnails() {
    const projects = await loadProjects();
    for (const project of projects) {
      const shareUrl = normalizeWistiaUrl(project.wistia_thumbnail_url);
      if (!shareUrl) continue;
      const card = findProjectCard(project);
      if (!card) continue;

      try {
        const meta = await requestOEmbed(shareUrl);
        await preloadImage(meta.thumbnail_url);
        const latestCard = findProjectCard(project);
        if (latestCard) setCardThumbnail(latestCard, project, meta.thumbnail_url);
      } catch (error) {
        const key = project.slug || project.title || shareUrl;
        if (!warned.has(key)) {
          warned.add(key);
          console.warn(`[Wistia] Could not resolve thumbnail for ${project.title || key}; the local thumbnail remains the fallback.`, error);
        }
      }
    }
  }

  function extractEmbedSrc(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    if (/<iframe\b/i.test(raw)) {
      const doc = new DOMParser().parseFromString(raw, 'text/html');
      return doc.querySelector('iframe')?.getAttribute('src') || '';
    }
    return raw;
  }

  function isWistiaUrl(value) {
    try {
      const url = new URL(value);
      return /(^|\.)wistia\.(?:com|net)$/i.test(url.hostname) && /\/embed\/iframe\//i.test(url.pathname);
    } catch (_) { return false; }
  }

  function providerAdjustedUrl(rawUrl, block) {
    try {
      const url = new URL(rawUrl);
      const host = url.hostname.toLowerCase();
      const hasAutoplay = typeof block.embed_autoplay === 'boolean';
      const hasMuted = typeof block.embed_muted === 'boolean';

      if (isWistiaUrl(url.href)) {
        if (hasAutoplay) {
          url.searchParams.delete('autoplay');
          url.searchParams.delete('autoPlay');
          if (block.embed_autoplay) url.searchParams.set('autoPlay', 'true');
        }
        if (hasMuted) {
          url.searchParams.delete('muted');
          if (block.embed_muted) url.searchParams.set('muted', 'true');
        }
      } else if (host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtube-nocookie.com') {
        if (hasAutoplay) url.searchParams.set('autoplay', block.embed_autoplay ? '1' : '0');
        if (hasMuted) url.searchParams.set('mute', block.embed_muted ? '1' : '0');
      } else if (host === 'player.vimeo.com') {
        if (hasAutoplay) url.searchParams.set('autoplay', block.embed_autoplay ? '1' : '0');
        if (hasMuted) url.searchParams.set('muted', block.embed_muted ? '1' : '0');
      }
      return url.href;
    } catch (_) {
      return rawUrl;
    }
  }

  async function applyEmbedSwitches() {
    const match = location.hash.match(/^#project\/([^/?#]+)/i);
    if (!match) return;
    let slug;
    try { slug = decodeURIComponent(match[1]); } catch (_) { slug = match[1]; }

    const projects = await loadProjects();
    if (location.hash !== `#project/${encodeURIComponent(slug)}` && location.hash !== `#project/${slug}`) return;
    const project = projects.find(item => item.slug === slug);
    if (!project || !Array.isArray(project.sections)) return;

    const blocks = project.sections.filter(block => {
      const type = block.type || block._block;
      return (type === 'embed' || type === 'video') && (block.embed_url || block.video_url);
    });
    const frames = [...document.querySelectorAll('#caseStudySections iframe')];
    blocks.forEach((block, index) => {
      const frame = frames[index];
      if (!frame) return;
      let current = frame.src;
      const rawSource = extractEmbedSrc(block.embed_url || block.video_url);

      // Defensive repair for the old cached converter that misread Wistia's
      // /embed/iframe/ path segment as a YouTube video ID.
      if (isWistiaUrl(rawSource)) {
        try {
          const frameUrl = new URL(current);
          if ((frameUrl.hostname === 'www.youtube-nocookie.com' || frameUrl.hostname === 'youtube-nocookie.com') && frameUrl.pathname === '/embed/iframe') {
            current = rawSource;
          }
        } catch (_) { current = rawSource; }
      }

      const next = providerAdjustedUrl(current, block);
      if (next && next !== frame.src) frame.src = next;
    });
  }

  function schedule(callback, flagName) {
    if (flagName === 'thumbnail') {
      if (refreshPending) return;
      refreshPending = true;
    } else {
      if (playbackPending) return;
      playbackPending = true;
    }
    requestAnimationFrame(() => {
      if (flagName === 'thumbnail') refreshPending = false;
      else playbackPending = false;
      callback();
    });
  }

  function init() {
    const grid = document.getElementById('grid');
    const sections = document.getElementById('caseStudySections');
    if (grid) new MutationObserver(() => schedule(refreshWistiaThumbnails, 'thumbnail'))
      .observe(grid, { childList: true, subtree: true });
    if (sections) new MutationObserver(() => schedule(applyEmbedSwitches, 'playback'))
      .observe(sections, { childList: true, subtree: true });

    schedule(refreshWistiaThumbnails, 'thumbnail');
    schedule(applyEmbedSwitches, 'playback');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
  window.addEventListener('hashchange', () => {
    schedule(refreshWistiaThumbnails, 'thumbnail');
    schedule(applyEmbedSwitches, 'playback');
  });
})();
