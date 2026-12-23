/* Wistia thumbnail resolver for Will3D-Art-PF.
 * Uses Wistia's documented JSONP endpoint so cross-origin browser requests
 * do not depend on fetch/CORS support. A local thumbnail remains as fallback.
 */
(() => {
  'use strict';

  const DATA_URL = 'data/case_studies.json';
  const oembedCache = new Map();
  const warnedSlugs = new Set();
  let projectsPromise;
  let callbackCounter = 0;
  let refreshQueued = false;

  function loadProjects() {
    if (!projectsPromise) {
      projectsPromise = fetch(DATA_URL, { cache: 'no-cache' })
        .then(response => {
          if (!response.ok) throw new Error(`Project data HTTP ${response.status}`);
          return response.json();
        })
        .then(data => Array.isArray(data) ? data : [])
        .catch(error => {
          console.warn('[Wistia] Could not load case study data:', error);
          return [];
        });
    }
    return projectsPromise;
  }

  function normalizeWistiaUrl(value) {
    let raw = String(value || '').trim();
    if (!raw) return '';
    if (raw.startsWith('//')) raw = `https:${raw}`;
    else if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;

    try {
      const url = new URL(raw);
      const host = url.hostname.toLowerCase();
      const validHost = host === 'wistia.com' || host.endsWith('.wistia.com') || host === 'wi.st';
      const validPath = /^\/(?:s|medias|embed\/iframe)\/[a-z0-9_-]+\/?$/i.test(url.pathname);
      if (!validHost || !validPath) return '';
      url.hash = '';
      return url.href;
    } catch (_) {
      return '';
    }
  }

  function getOembed(url) {
    if (oembedCache.has(url)) return oembedCache.get(url);

    const request = new Promise((resolve, reject) => {
      const callbackName = `__will3dWistiaOembed${++callbackCounter}`;
      const script = document.createElement('script');
      let settled = false;

      const cleanup = () => {
        window.clearTimeout(timeoutId);
        script.remove();
        try { delete window[callbackName]; } catch (_) { window[callbackName] = undefined; }
      };
      const finish = (error, data) => {
        if (settled) return;
        settled = true;
        cleanup();
        if (error) reject(error);
        else resolve(data);
      };
      const timeoutId = window.setTimeout(() => {
        finish(new Error('Wistia oEmbed did not return a response. The Share Link may be locked or private.'));
      }, 12000);

      window[callbackName] = data => {
        if (!data || typeof data.thumbnail_url !== 'string' || !data.thumbnail_url) {
          finish(new Error('Wistia returned no thumbnail. Check that the Share Link is public.'));
          return;
        }
        finish(null, data);
      };

      const endpoint = new URL('https://fast.wistia.com/oembed.json');
      endpoint.searchParams.set('url', url);
      endpoint.searchParams.set('callback', `window.${callbackName}`);
      script.async = true;
      script.src = endpoint.href;
      script.onerror = () => finish(new Error('Could not contact the Wistia oEmbed service.'));
      document.head.append(script);
    });

    // Keep failures cached for this page load to avoid repeated failed requests
    // while the project grid is being re-rendered or filtered.
    oembedCache.set(url, request);
    return request;
  }

  function preloadImage(url) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('Wistia thumbnail image could not be loaded.'));
      image.src = url;
    });
  }

  function findProjectCard(project) {
    const cards = [...document.querySelectorAll('.project')];
    return cards.find(card => card.dataset.projectSlug === String(project.slug || '')) ||
      cards.find(card => card.querySelector('.ptitle')?.textContent.trim() === String(project.title || '').trim()) ||
      null;
  }

  function replaceCardThumbnail(card, project, thumbnailUrl) {
    const thumb = card.querySelector('.thumb');
    if (!thumb) return;

    let image = thumb.querySelector('img');
    if (!image) {
      thumb.classList.remove('thumb-placeholder');
      [...thumb.childNodes].forEach(node => {
        if (node.nodeType === Node.TEXT_NODE) node.remove();
      });
      thumb.querySelector('.thumb-placeholder-text')?.remove();
      image = document.createElement('img');
      image.width = 808;
      image.height = 632;
      image.loading = 'lazy';
      image.alt = project.title || '';
      thumb.prepend(image);
    }

    image.src = thumbnailUrl;
    image.alt = project.title || image.alt || '';
  }

  async function refreshThumbnails() {
    const projects = await loadProjects();
    for (const project of projects) {
      const shareUrl = normalizeWistiaUrl(project.wistia_thumbnail_url);
      if (!shareUrl) continue;

      const card = findProjectCard(project);
      if (!card) continue;

      try {
        const metadata = await getOembed(shareUrl);
        await preloadImage(metadata.thumbnail_url);
        // The grid may have been replaced while the Wistia request was running.
        const currentCard = findProjectCard(project);
        if (currentCard) replaceCardThumbnail(currentCard, project, metadata.thumbnail_url);
      } catch (error) {
        const key = String(project.slug || project.title || shareUrl);
        if (!warnedSlugs.has(key)) {
          warnedSlugs.add(key);
          console.warn(`[Wistia] Thumbnail not available for ${project.title || key}. The uploaded thumbnail is kept as fallback.`, error);
        }
      }
    }
  }

  function scheduleRefresh() {
    if (refreshQueued) return;
    refreshQueued = true;
    window.requestAnimationFrame(() => {
      refreshQueued = false;
      refreshThumbnails();
    });
  }

  function init() {
    const grid = document.getElementById('grid');
    if (grid) {
      const observer = new MutationObserver(scheduleRefresh);
      observer.observe(grid, { childList: true, subtree: true });
    }
    scheduleRefresh();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
