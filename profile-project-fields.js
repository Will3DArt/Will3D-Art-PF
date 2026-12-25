/* Profile CV download + project specialization display for Will3D-Art-PF.
 * Loaded after app.js. Wraps existing top-level functions instead of replacing
 * the main application file, preserving the live site's existing behavior.
 */
(() => {
  'use strict';
  if (window.__will3dProfileProjectFieldsInstalled) return;
  window.__will3dProfileProjectFieldsInstalled = true;

  function safeAsset(path) {
    if (typeof path !== 'string' || !path.trim()) return '';
    try {
      const cleanPath = path.trim().replace(/^\/+/, '');
      return new URL(cleanPath, document.baseURI).href;
    } catch (_) {
      return '';
    }
  }

  function renderCvLink() {
    const info = typeof infoData !== 'undefined' ? infoData : null;
    const list = document.getElementById('profileLinks');
    if (!list || !info) return;

    list.querySelector('[data-profile-cv-link]')?.remove();
    const cvHref = safeAsset(info.cv_pdf || '');
    if (!cvHref) {
      list.hidden = list.children.length === 0;
      return;
    }

    const link = document.createElement('a');
    link.className = 'profile-link';
    link.href = cvHref;
    link.download = 'CV.pdf';
    link.textContent = 'Download CV (PDF) ↓';
    link.setAttribute('aria-label', 'Download CV PDF');
    link.dataset.profileCvLink = 'true';
    list.append(link);
    list.hidden = false;
  }

  function decorateProjectMeta(card, project) {
    const meta = card?.querySelector('.pmeta');
    if (!meta) return;

    const category = String(project.category || 'Other').trim();
    const specialization = String(project.specialization || '').trim();
    meta.replaceChildren();
    meta.style.alignItems = 'center';
    meta.style.gap = '7px';
    meta.style.flexWrap = 'wrap';

    const categoryNode = document.createElement('span');
    categoryNode.className = 'pmeta-category';
    categoryNode.textContent = category;
    meta.append(categoryNode);

    if (specialization) {
      const separator = document.createElement('span');
      separator.className = 'pmeta-separator';
      separator.textContent = '·';
      separator.setAttribute('aria-hidden', 'true');
      separator.style.color = '#bbb';

      const specializationNode = document.createElement('span');
      specializationNode.className = 'pmeta-specialization';
      specializationNode.textContent = specialization;
      specializationNode.style.color = '#555';
      specializationNode.style.fontWeight = '500';
      meta.append(separator, specializationNode);
    }
  }

  // All project cards are built through createProjectCard(). Category remains
  // the only value used by the filter controls; specialization is display-only.
  if (typeof createProjectCard === 'function') {
    const originalCreateProjectCard = createProjectCard;
    createProjectCard = function (project) {
      const card = originalCreateProjectCard(project);
      decorateProjectMeta(card, project || {});
      return card;
    };
  }

  // The detail page's existing metadata line shows Category and Specialization.
  if (typeof openProject === 'function') {
    const originalOpenProject = openProject;
    openProject = function (slug) {
      const result = originalOpenProject(slug);
      const project = typeof getPublishedProjects === 'function'
        ? getPublishedProjects().find(item => item.slug === slug)
        : null;
      const meta = document.getElementById('postCategory');
      if (meta && project) {
        meta.textContent = [project.category, project.specialization]
          .map(value => String(value || '').trim())
          .filter(Boolean)
          .join('  ·  ');
        meta.hidden = !meta.textContent;
      }
      return result;
    };
  }

  // CV is appended inside the current profile links row after the normal links.
  if (typeof renderInfo === 'function') {
    const originalRenderInfo = renderInfo;
    renderInfo = function (...args) {
      const result = originalRenderInfo.apply(this, args);
      renderCvLink();
      return result;
    };
  }

  // If app.js completed its initial data load before this deferred script ran,
  // refresh the visible home cards/profile and restore metadata on a deep link.
  if (typeof infoData !== 'undefined' && Object.keys(infoData || {}).length && typeof renderInfo === 'function') {
    renderInfo();
  }
  if (typeof portfolio !== 'undefined' && Array.isArray(portfolio) && portfolio.length) {
    if (typeof renderProjects === 'function') renderProjects();
    const match = location.hash.match(/^#project\/(.+)$/);
    if (match && typeof openProject === 'function') {
      let slug = match[1];
      try { slug = decodeURIComponent(slug); } catch (_) {}
      openProject(slug);
    }
  }
})();
