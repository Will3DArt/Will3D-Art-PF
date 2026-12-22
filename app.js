'use strict';
const DATA_PROFILE = 'data/profile.json';
const DATA_PROJECTS = 'data/projects.json';
const FALLBACK_NAME = 'Tung Nguyen';
let profile = {};
let projects = [];
let activeFilter = 'All';
const $ = (id) => document.getElementById(id);
function safeUrl(value, relative = false) {
  if (!value || typeof value !== 'string') return '';
  try {
    const parsed = new URL(value.trim(), window.location.href);
    if (!['https:', 'http:'].includes(parsed.protocol)) return '';
    if (!relative && !/^https?:\/\//i.test(value.trim())) return '';
    return parsed.href;
  } catch { return ''; }
}
function assetUrl(value) { return safeUrl(value, true); }
function escapeHtml(value = '') { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function inlineMarkdown(source) {
  let text = escapeHtml(source);
  text = text.replace(/`([^`]+)`/g, '<code>$1</code>');
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  text = text.replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, (_m, label, href) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`);
  return text;
}
function markdownToHtml(markdown) {
  const lines = String(markdown || '').replace(/\r/g, '').split('\n');
  const out = []; let paragraph = [], list = [], quote = [];
  const flushParagraph = () => { if (paragraph.length) out.push(`<p>${inlineMarkdown(paragraph.join(' '))}</p>`); paragraph = []; };
  const flushList = () => { if (list.length) out.push(`<ul>${list.map(x => `<li>${inlineMarkdown(x)}</li>`).join('')}</ul>`); list = []; };
  const flushQuote = () => { if (quote.length) out.push(`<blockquote><p>${inlineMarkdown(quote.join(' '))}</p></blockquote>`); quote = []; };
  for (const line of lines) {
    const h = line.match(/^(#{1,3})\s+(.+)$/), li = line.match(/^\s*[-*+]\s+(.+)$/), q = line.match(/^>\s?(.*)$/);
    if (h) { flushParagraph(); flushList(); flushQuote(); const n=h[1].length; out.push(`<h${n}>${inlineMarkdown(h[2])}</h${n}>`); }
    else if (li) { flushParagraph(); flushQuote(); list.push(li[1]); }
    else if (q) { flushParagraph(); flushList(); quote.push(q[1]); }
    else if (!line.trim()) { flushParagraph(); flushList(); flushQuote(); }
    else { flushList(); flushQuote(); paragraph.push(line.trim()); }
  }
  flushParagraph(); flushList(); flushQuote(); return out.join('\n');
}
function youtubeEmbedUrl(value) {
  try {
    const u = new URL(value), host = u.hostname.replace(/^www\./,'').replace(/^m\./,'').toLowerCase(); let id='';
    if (host === 'youtu.be') id = u.pathname.split('/').filter(Boolean)[0] || '';
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') id = u.searchParams.get('v') || '';
      else { const p=u.pathname.split('/').filter(Boolean); if (['embed','shorts','live'].includes(p[0])) id=p[1]||''; }
    }
    return /^[A-Za-z0-9_-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : '';
  } catch { return ''; }
}
function normalizeProject(p, i) {
  return { ...p, slug:String(p.slug || `project-${i+1}`), title:String(p.title || 'Untitled project'), category:String(p.category || 'Other'), thumbnail:String(p.thumbnail || ''), description:String(p.description || ''), body:String(p.body || ''), videos:Array.isArray(p.videos) ? p.videos.filter(x=>typeof x==='string'&&x.trim()) : [], behance_url:String(p.behance_url||''), behance_embed_url:String(p.behance_embed_url||''), published:p.published!==false, sort_order:Number.isFinite(Number(p.sort_order))?Number(p.sort_order):9999 };
}
function renderProfile() {
  const p=profile||{}, name=p.name||FALLBACK_NAME;
  const siteTitle=String(p.site_title||name||FALLBACK_NAME).trim()||FALLBACK_NAME;
  document.title=siteTitle;
  $('brandHome').textContent=siteTitle;
  $('profileName').textContent=name; $('footerName').textContent=name;
  $('profileRole').textContent=p.role||''; $('profileRole').hidden=!p.role;
  $('profileLocation').textContent=p.location?`⌖　${p.location}`:''; $('profileLocation').hidden=!p.location;
  $('profileAvailability').textContent=p.availability||''; $('profileAvailability').hidden=!p.availability;
  $('profileBio').textContent=p.bio||''; $('profileBio').hidden=!p.bio;
  const av=assetUrl(p.avatar);
  if (av) { $('avatarImage').src=av; $('avatarImage').hidden=false; $('avatarInitial').hidden=true; }
  else { $('avatarImage').hidden=true; $('avatarInitial').hidden=false; $('avatarInitial').textContent=name.trim().charAt(0).toUpperCase()||'T'; }
  const banner=assetUrl(p.banner);
  $('profileBanner').style.backgroundImage=banner?`url(${JSON.stringify(banner)})`:'linear-gradient(110deg,#171b22,#4c5664 55%,#b7bdc4)';
  const links=$('profileLinks'); links.replaceChildren(); const social=[];
  if(p.behance) social.push({label:'My Behance',url:p.behance}); if(p.email) social.push({label:'Contact',url:`mailto:${p.email}`}); if(Array.isArray(p.social_links)) social.push(...p.social_links);
  for(const item of social){const label=String(item.label||'Link'), raw=String(item.url||''); const href=raw.startsWith('mailto:')?raw:safeUrl(raw); if(!href)continue; const a=document.createElement('a');a.className='profile-link';a.href=href;a.textContent=`${label} ↗`;if(!href.startsWith('mailto:')){a.target='_blank';a.rel='noopener noreferrer';}links.append(a);}
  links.hidden=!links.children.length; $('statProjects').textContent=String(projects.length); $('statAppreciations').textContent=p.appreciations||'—'; $('statFollowers').textContent=p.followers||'—'; $('statFollowing').textContent=p.following||'—'; $('profileStats').hidden=p.show_stats===false;
}
function renderFilters(){const root=$('filters'), cats=[...new Set(projects.map(p=>p.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b));const all=['All',...cats];if(!all.includes(activeFilter))activeFilter='All';root.replaceChildren();for(const c of all){const b=document.createElement('button');b.className=`filter${c===activeFilter?' active':''}`;b.dataset.filter=c;b.textContent=c;root.append(b);}}
function visibleProjects(){return projects.filter(p=>p.published&&(activeFilter==='All'||p.category===activeFilter));}
function makePlaceholder(root){const d=document.createElement('div');d.className='thumb-placeholder';d.textContent='Project thumbnail';root.append(d);}
function renderProjects(){const items=visibleProjects();$('countLabel').textContent=`${items.length} projects`;const root=$('grid');root.replaceChildren();if(!items.length){const e=document.createElement('div');e.className='empty';e.textContent=projects.length?'No published projects in this category yet.':'No projects have been published yet.';root.append(e);return;}
  for(const p of items){const card=document.createElement('article');card.className='project';card.tabIndex=0;card.setAttribute('role','link');const thumb=document.createElement('div');thumb.className='thumb';const src=assetUrl(p.thumbnail);if(src){const img=document.createElement('img');img.src=src;img.alt=p.title;img.loading='lazy';img.onerror=()=>{thumb.replaceChildren();makePlaceholder(thumb);};thumb.append(img);}else makePlaceholder(thumb);const title=document.createElement('div');title.className='ptitle';title.textContent=p.title;const meta=document.createElement('div');meta.className='pmeta';const c=document.createElement('span');c.textContent=p.category;const v=document.createElement('span');v.textContent=`▶ ${p.videos.length} videos`;meta.append(c,v);card.append(thumb,title,meta);card.addEventListener('click',()=>openProject(p.slug));card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openProject(p.slug);}});root.append(card);}}
function addVideos(videos){const root=$('postVideos');root.replaceChildren();for(const v of videos||[]){const src=youtubeEmbedUrl(v);if(!src)continue;const wrap=document.createElement('div');wrap.className='video';const iframe=document.createElement('iframe');iframe.src=src;iframe.title='YouTube video';iframe.loading='lazy';iframe.referrerPolicy='strict-origin-when-cross-origin';iframe.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';iframe.allowFullscreen=true;wrap.append(iframe);root.append(wrap);}root.hidden=!root.children.length;}
function extractBehanceEmbedUrl(input){
  if(!input||typeof input!=='string')return '';
  let candidate=input.trim();
  // Accept either the iframe src URL or the complete iframe snippet copied from Behance.
  if(/<iframe\b/i.test(candidate)){
    const match=candidate.match(/\bsrc\s*=\s*(['\"])(.*?)\1/i);
    if(!match)return '';
    candidate=match[2].replace(/&amp;/g,'&').trim();
  }
  const normalized=safeUrl(candidate);
  if(!normalized)return '';
  try{
    const url=new URL(normalized);
    const host=url.hostname.toLowerCase();
    const isBehanceHost=host==='behance.net'||host==='www.behance.net';
    const isProjectEmbed=/^\/embed\/project\/\d+\/?$/.test(url.pathname);
    return isBehanceHost&&isProjectEmbed?url.href:'';
  }catch{return ''; }
}
function addBehance(p){
  const root=$('behanceArea');root.replaceChildren();
  const embed=extractBehanceEmbedUrl(p.behance_embed_url);
  if(embed){
    const heading=document.createElement('div');heading.className='behance-heading';heading.textContent='Behance project preview';root.append(heading);
    const wrap=document.createElement('div');wrap.className='behance-embed-wrap';
    const frame=document.createElement('iframe');frame.src=embed;frame.title=`${p.title} — Behance preview`;frame.loading='lazy';frame.referrerPolicy='strict-origin-when-cross-origin';frame.allow='clipboard-write *; fullscreen *';frame.allowFullscreen=true;
    wrap.append(frame);root.append(wrap);
    const note=document.createElement('p');note.className='behance-note';note.textContent='This is Behance’s embedded project preview card. Selecting the card may open the original Behance project in a new tab.';root.append(note);
  }
  const direct=safeUrl(p.behance_url);
  if(direct){const actions=document.createElement('div');actions.className='behance-actions';const a=document.createElement('a');a.className='btn blue';a.href=direct;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Open full project on Behance ↗';actions.append(a);root.append(actions);}
  root.hidden=!root.children.length;
}
function openProject(slug){const p=projects.find(x=>x.slug===slug&&x.published);if(!p)return;$('homeView').classList.remove('active');$('postView').classList.add('active');$('postCategory').textContent=p.category||'Other';$('postTitle').textContent=p.title;$('postDescription').textContent=p.description||'';$('postDescription').hidden=!p.description;const cover=assetUrl(p.thumbnail);$('postCover').src=cover;$('postCover').hidden=!cover;$('postBody').innerHTML=markdownToHtml(p.body||'');$('postBody').hidden=!p.body;addVideos(p.videos);addBehance(p);const hash=`#project/${encodeURIComponent(p.slug)}`;if(location.hash!==hash)history.pushState(null,'',hash);window.scrollTo(0,0);}
function goHome(updateHash=true){$('postView').classList.remove('active');$('homeView').classList.add('active');if(updateHash&&location.hash)history.pushState(null,'',location.pathname+location.search);window.scrollTo(0,0);}
function routeFromHash(){const m=location.hash.match(/^#project\/(.+)$/);if(!m){goHome(false);return;}let slug;try{slug=decodeURIComponent(m[1]);}catch{slug=m[1];}if(projects.some(p=>p.slug===slug&&p.published))openProject(slug);else goHome(false);}
async function loadJson(path){const url=new URL(path,document.baseURI);url.searchParams.set('v',String(Date.now()));const r=await fetch(url.href,{cache:'no-store'});if(!r.ok)throw new Error(`${path} returned HTTP ${r.status}`);return r.json();}
async function boot(){ $('year').textContent=String(new Date().getFullYear());$('grid').innerHTML='<div class="loading">Loading portfolio…</div>';$('siteStatus').textContent='Loading';try{const [p,list]=await Promise.all([loadJson('data/profile.json'),loadJson('data/projects.json')]);profile=p&&typeof p==='object'?p:{};projects=Array.isArray(list)?list.map(normalizeProject).filter(x=>x.published):[];projects.sort((a,b)=>a.sort_order-b.sort_order||a.title.localeCompare(b.title));renderProfile();renderFilters();renderProjects();$('siteStatus').textContent='Portfolio';routeFromHash();}catch(error){console.error(error);$('siteStatus').textContent='Content unavailable';$('grid').innerHTML='<div class="error">Không thể tải portfolio. Hãy kiểm tra data/profile.json và data/projects.json trong repository.</div>';$('countLabel').textContent='Unable to load';}}
$('brandHome').addEventListener('click',e=>{e.preventDefault();goHome();});$('backBtn').addEventListener('click',e=>{e.preventDefault();goHome();});$('filters').addEventListener('click',e=>{const b=e.target.closest('.filter');if(!b)return;activeFilter=b.dataset.filter;renderFilters();renderProjects();});window.addEventListener('hashchange',routeFromHash);window.addEventListener('popstate',routeFromHash);boot();
