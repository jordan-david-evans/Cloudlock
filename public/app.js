import {
  STAGES, abilitySteps, cleanBuild, emptyBuild, estimatePurchases, placePurchase, readShare, shareHash
} from './build.js';
import { calculateStats } from './analysis.js';
import { abilityDetails, itemEffectsMarkup, purchaseImpact, renderAnalysis, text as escape } from './analysis-view.js';
import { enablePlannerDrag } from './drag.js';

const $ = (id) => document.getElementById(id);
const number = new Intl.NumberFormat('en');
// Retain the original storage prefix so the public rename preserves saved builds.
const storageKey = 'cloudlock:v1:';
const shared = readShare(location.hash);
const heroFromLink = new URLSearchParams(location.search).get('hero');
const draft = load('draft', {});
const catalogState = { category: 'all', stage: 0 };
let build = shared ?? cleanBuild(draft?.build) ?? emptyBuild();
let activeId = shared ? null : draft?.id ?? null;
let builds = readLibrary();
let catalog;
let itemsById = new Map();
let modalKind = '';
let modalData = {};
let announcementTimer;
let purchasePlan;

function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(storageKey + key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function store(key, data) {
  try {
    localStorage.setItem(storageKey + key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

function readLibrary() {
  const list = load('library', []);
  if (!Array.isArray(list)) return [];
  return list.flatMap((entry) => {
    const saved = cleanBuild(entry?.build);
    return saved && typeof entry.id === 'string' && typeof entry.updated === 'string'
      ? [{ ...entry, build: saved }] : [];
  });
}

function img(src, className, lazy = true) {
  if (!src) return `<span class="${className} image-placeholder" aria-hidden="true"></span>`;
  return `<img src="${escape(src)}" class="${className}" alt="" decoding="async"${lazy ? ' loading="lazy"' : ''}>`;
}

function iconButton(action, label, symbol, attrs = '') {
  return `<button class="icon-button" type="button" data-action="${action}" aria-label="${escape(label)}" title="${escape(label)}" ${attrs}>${symbol}</button>`;
}

function grip(kind, value, name, action) {
  return `<button class="grip" type="button" data-drag-kind="${kind}" data-drag-value="${value}"
    data-drag-label="${escape(name)}" data-action="${action}" data-id="${value}"
    aria-label="${escape('Drag or tap to move ' + name)}" title="Drag or tap to move"><span aria-hidden="true"></span></button>`;
}

function announce(message) {
  const notice = $('announcement');
  clearTimeout(announcementTimer);
  notice.textContent = message;
  notice.classList.add('visible');
  announcementTimer = setTimeout(() => notice.classList.remove('visible'), 3000);
}

function currentHero() {
  return catalog?.heroes.find((hero) => hero.id === build.hero?.id);
}

function entityRef({ id, name }) {
  return { id, name };
}

function detachBuildLink() {
  const url = new URL(location.href);
  if (url.hash.startsWith('#build=') || url.searchParams.has('hero')) {
    if (url.hash.startsWith('#build=')) url.hash = '';
    url.searchParams.delete('hero');
    history.replaceState(null, '', url);
  }
}

function saveDraft() {
  detachBuildLink();
  store('draft', { id: activeId, build });
}

function displayName(value = build) {
  return value.name.trim() || `${value.hero?.name ? value.hero.name + ' build' : 'Untitled build'}`;
}

function renderHeader() {
  const hero = currentHero();
  const photo = hero ? img(hero.artwork || hero.portrait, 'hero-portrait', false) : '';
  $('hero-art').innerHTML = hero?.background
    ? img(hero.background, 'hero-backdrop', false) + photo : photo;
  $('hero-selector-label').textContent = hero?.name ?? build.hero?.name ?? 'Choose hero';
  $('hero-role').textContent = hero?.role ||
    (hero ? '' : build.hero ? 'Hero unavailable in the current catalog.' : 'Choose a hero to start planning.');
  $('build-name').value = build.name;
  $('notes').value = build.notes;
}

function renderLibraryCount() {
  $('library-count').hidden = builds.length === 0;
  $('library-count').textContent = builds.length;
}

function renderStages() {
  purchasePlan = estimatePurchases(build.stages, itemsById);
  const { prices, total, subtotals, missing, purchases } = purchasePlan;
  $('build-total').textContent = missing ? `${number.format(total)}+` : number.format(total);
  $('build-total').title = 'Estimated spend after credit for previously purchased components';
  $('build-warning').hidden = missing === 0;
  $('build-warning').textContent = `${missing} unavailable ${missing === 1 ? 'item is' : 'items are'} excluded from the estimate.`;
  $('stages').innerHTML = STAGES.map((title, stage) => {
    const active = stage === catalogState.stage;
    const entries = build.stages[stage];
    return `<section class="stage ${active ? 'stage-active' : ''}" aria-label="${title}"
      data-drop-stage="${stage}" data-drop-count="${entries.length}">
      <div class="stage-heading">
        <span class="stage-dot" aria-hidden="true"></span><h3>${title}</h3>
        <span class="stage-cost">${number.format(subtotals[stage])}</span>
      </div>
      ${entries.length ? `<ol class="purchase-list">${entries.map((entry, index) => {
        const item = itemsById.get(entry.id);
        const name = item?.name ?? (entry.name || 'Unavailable item');
        const credit = purchases.get(entry.id)?.discount;
        return `<li data-item-step="${index}">
          ${grip('item', entry.id, name, 'edit-item')}
          <button class="purchase-item" type="button" data-action="details" data-id="${entry.id}">
            ${img(item?.image, 'shop-icon ' + (item?.category ?? ''))}
            <span><strong>${escape(name)}</strong>
            <small>${item ? number.format(prices.get(entry.id)) + ' souls' : 'Unavailable'}${credit ? ' <i title="Component credit applied" aria-hidden="true">↳</i>' : ''}</small></span>
          </button>
          ${iconButton('edit-item', 'Move or remove ' + name, '⋯', `data-id="${entry.id}"`)}
        </li>`;
      }).join('')}</ol>` : ''}
      <button class="stage-add" type="button" data-action="browse-stage" data-stage="${stage}" ${catalog ? '' : 'disabled'}>
        <span aria-hidden="true">＋</span> Add items
      </button>
    </section>`;
  }).join('');
  $('drop-rail').innerHTML = STAGES.map((name, stage) => `<span data-drop-stage="${stage}"
    data-drop-count="${build.stages[stage].length}">${name}</span>`).join('');
  if (catalog) renderBuildStats();
}

function scenario() {
  return {
    stage: Number($('analysis-stage').value),
    earned: $('earned-souls').value ? Math.max(0, Math.min(999999, Number($('earned-souls').value))) : null
  };
}

function renderBuildStats() {
  renderAnalysis({ hero: currentHero(), purchasePlan, itemsById, ...scenario() });
}

function renderAbilities() {
  const abilities = currentHero()?.abilities ?? [];
  const steps = abilitySteps(build.abilityOrder, abilities);
  $('abilities').innerHTML = abilities.map((ability) => {
    const count = steps.filter((step) => step.id === ability.id && step.label !== 'Unavailable').length;
    const rank = Math.max(0, count - (ability.startTrained ? 0 : 1));
    const canLevel = count < ability.ranks.length + (ability.startTrained ? 0 : 1);
    const next = count || ability.startTrained ? `Rank ${rank + 1}` : 'Unlock';
    const description = count || ability.startTrained ? ability.ranks[rank] : ability.description;
    return `<div class="ability-card"><button class="ability" type="button" data-action="ability" data-id="${ability.id}"
        aria-disabled="${!canLevel}" title="${escape(description || ability.description)}">
        ${img(ability.image, 'ability-icon')}
        <span class="ability-label"><strong>${escape(ability.name)}</strong>
        <small>${canLevel ? next : 'Max rank'}</small></span>
      </button>${iconButton('ability-details', 'View ' + ability.name + ' stats', 'i', `data-id="${ability.id}"`)}</div>`;
  }).join('');
  $('ability-path').innerHTML = steps.map((step, index) => `<li data-ability-step="${index}">
    ${grip('ability', index, step.name || 'Unknown ability', 'edit-ability')}
    ${img(step.image, 'step-icon')}<span>${escape(step.name || 'Unknown ability')} <small>${step.label}</small></span>
  </li>`).join('');
  $('empty-abilities').textContent = abilities.length ? 'Your ability order will appear here.' : 'Choose a hero with abilities to plan an order.';
  $('empty-abilities').hidden = steps.length > 0;
  $('undo-ability').disabled = !steps.length;
}

function renderCatalog() {
  if (!catalog) return;
  const query = $('item-search').value.trim().toLowerCase();
  const tier = $('tier-filter').value;
  const inBuild = new Set(build.stages.flat().map((item) => item.id));
  const filtered = catalog.items.filter((item) =>
    (catalogState.category === 'all' || item.category === catalogState.category) &&
    (tier === 'all' || String(item.tier) === tier) &&
    (!query || item.search.includes(query)));
  const list = $('item-list');
  const focused = document.activeElement?.closest('.catalog-item button');
  $('catalog-count').textContent = `${filtered.length} ${filtered.length === 1 ? 'item' : 'items'}`;
  list.innerHTML = filtered.length ? filtered.map((item) => {
    const selected = inBuild.has(item.id);
    return `<div class="catalog-item ${item.category}">
      ${grip('catalog', item.id, item.name, 'stage-picker')}
      <button class="item-info" type="button" data-action="details" data-id="${item.id}">
        ${img(item.image, 'shop-icon ' + item.category)}
        <span class="item-label"><strong>${escape(item.name)}</strong><small>Tier ${escape(item.tier)} <span aria-hidden="true">·</span> ${item.category}</small></span>
      </button>
      <span class="item-cost">${number.format(item.cost)}</span>
      ${iconButton('add-item', selected ? `${item.name} is in the build` : `Add ${item.name}`, selected ? '✓' : '+',
        `data-id="${item.id}" aria-disabled="${selected}"`)}
    </div>`;
  }).join('') : '<p class="catalog-empty">No items match these filters.</p>';
  if (focused) list.querySelector(`[data-action="${focused.dataset.action}"][data-id="${focused.dataset.id}"]`)?.focus({ preventScroll: true });
}

function renderBuild() {
  renderHeader();
  renderStages();
  renderAbilities();
  renderCatalog();
  renderLibraryCount();
}

async function loadCatalog() {
  $('load-error').hidden = true;
  $('item-list').setAttribute('aria-busy', 'true');
  $('item-list').innerHTML = '<p class="catalog-empty">Loading the shop…</p>';
  $('data-status').dataset.state = 'loading';
  $('data-status').textContent = 'Connecting to Deadlock API';
  try {
    const response = await fetch('/api/catalog?schema=4');
    if (!response.ok) throw new Error('Catalog unavailable');
    const data = await response.json();
    if (!data.heroes?.length || !data.items?.length) throw new Error('Catalog unavailable');
    catalog = data;
    for (const item of catalog.items) {
      item.search = [item.name, ...item.stats.map((stat) => stat.label),
        ...(item.effects ?? []).map((effect) => effect.text)].join(' ').toLowerCase();
    }
    catalog.items.sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name));
    itemsById = new Map(catalog.items.map((item) => [item.id, item]));
    const linkedHero = !shared && /^\d+$/.test(heroFromLink ?? '') &&
      catalog.heroes.find((hero) => hero.id === Number(heroFromLink));
    if (linkedHero) {
      build = emptyBuild(entityRef(linkedHero));
      activeId = null;
    }
    if (!build.hero) {
      build.hero = entityRef(catalog.heroes.find((hero) => hero.name === 'Wraith') ?? catalog.heroes[0]);
    }
    $('tier-filter').innerHTML = '<option value="all">All tiers</option>' +
      [...new Set(catalog.items.map((item) => item.tier))].sort((a, b) => a - b)
        .map((tier) => `<option value="${tier}">Tier ${tier}</option>`).join('');
    document.querySelectorAll('[data-ready]').forEach((element) => { element.disabled = false; });
    $('data-status').dataset.state = data.status;
    $('data-status').textContent = data.status === 'cached' ? 'Cached game data' : 'Live game data';
    $('data-status').title = 'Last synced ' + new Date(data.updatedAt).toLocaleString();
    renderBuild();
  } catch {
    $('data-status').dataset.state = 'error';
    $('data-status').textContent = 'Game data unavailable';
    $('load-message').textContent = 'Couldn’t load the Deadlock catalog. Try again shortly.';
    $('load-error').hidden = false;
    $('item-list').innerHTML = '<p class="catalog-empty">The shop is unavailable.</p>';
  } finally {
    $('item-list').setAttribute('aria-busy', 'false');
  }
}

function openModal(kind, title, body, data = {}) {
  modalKind = kind;
  modalData = data;
  $('modal-title').textContent = title;
  $('modal-body').innerHTML = body;
  if (!$('modal').open) $('modal').showModal();
  ($('modal-body').querySelector('[autofocus]') ?? $('modal').querySelector('[data-action="close"]')).focus();
}

function renderHeroChoices(query = '') {
  const matches = catalog.heroes.filter((hero) => hero.name.toLowerCase().includes(query.trim().toLowerCase()));
  $('hero-choices').innerHTML = matches.map((hero) => `<button type="button" class="hero-choice"
      data-action="pick-hero" data-id="${hero.id}" aria-pressed="${build.hero?.id === hero.id}">
      ${img(hero.portrait, 'choice-icon')}<span>${escape(hero.name)}</span></button>`).join('') ||
    '<p class="catalog-empty">No matching heroes.</p>';
}

function showHeroes() {
  openModal('heroes', 'Choose a hero', `
    <label class="sr-only" for="hero-search">Search heroes</label>
    <input type="search" placeholder="Search heroes…" id="hero-search" autocomplete="off" autofocus>
    <div class="hero-choices" id="hero-choices"></div>`);
  $('hero-search').addEventListener('input', (event) => renderHeroChoices(event.target.value));
  renderHeroChoices();
}

function pickHero(id) {
  if (id === build.hero?.id) {
    $('modal').close();
    return;
  }
  const hero = catalog.heroes.find((entry) => entry.id === id);
  if (!hero) return;
  if (build.abilityOrder.length && modalKind !== 'confirm-hero') {
    openModal('confirm-hero', 'Change hero?', `<p>Changing to ${escape(hero.name)} clears the current ability order. Your items and notes will carry over.</p>
      <div class="dialog-actions"><button class="button outline" type="button" data-action="heroes">Keep current hero</button>
      <button class="button primary" type="button" data-action="pick-hero" data-id="${id}">Change hero</button></div>`);
    return;
  }
  build.hero = entityRef(hero);
  build.abilityOrder = [];
  $('modal').close();
  renderBuild();
  saveDraft();
}

function locateItem(id) {
  const stage = build.stages.findIndex((entries) => entries.some((entry) => entry.id === id));
  return stage < 0 ? null : { stage, index: build.stages[stage].findIndex((entry) => entry.id === id) };
}

function setStage(stage) {
  catalogState.stage = stage;
  $('add-stage').value = stage;
  renderStages();
}

function addItem(id) {
  const item = itemsById.get(id);
  if (!item || locateItem(id)) return;
  const stage = build.stages[catalogState.stage];
  if (stage.length >= 60) {
    announce('This stage has reached 60 items.');
    return;
  }
  stage.push(entityRef(item));
  saveDraft();
  renderStages();
  renderCatalog();
  announce(`Added ${item.name} to ${STAGES[catalogState.stage].toLowerCase()}.`);
  if (modalKind === 'details' && $('modal').open) {
    $('modal').close();
    document.querySelector(`.catalog-item [data-action="details"][data-id="${id}"]`)?.focus({ preventScroll: true });
  }
}

function showDetails(id) {
  const item = itemsById.get(id);
  if (!item) {
    showItemOrder(id);
    return;
  }
  const location = locateItem(id);
  const components = item.components.map((component) => itemsById.get(component)?.name).filter(Boolean);
  const stages = build.stages.slice(0, catalogState.stage + 1).map((stage) => [...stage]);
  if (!location) stages.at(-1).push(entityRef(item));
  const purchase = location ? purchasePlan.purchases.get(id) : estimatePurchases(stages, itemsById).purchases.get(id);
  openModal('details', item.name, `
    <div class="detail-meta ${item.category}">${img(item.image, 'shop-icon ' + item.category, false)}
      <div><strong>${number.format(item.cost)} souls</strong><br><span>Tier ${item.tier} · ${item.category} · ${item.active ? 'Active' : 'Passive'}</span></div>
      ${location ? `<button type="button" class="button outline" data-action="edit-item" data-id="${id}">Move or remove</button>`
      : `<button type="button" class="button primary" data-action="add-item" data-id="${id}">Add to ${STAGES[catalogState.stage].toLowerCase()}</button>`}</div>
    ${components.length ? `<p><strong>Components</strong> · ${escape(components.join(', '))}</p>` : ''}
    ${purchaseImpact(currentHero(), purchase, itemsById, scenario().earned,
      location ? 'Purchase impact' : `Added in ${STAGES[catalogState.stage].toLowerCase()}`)}
    ${itemEffectsMarkup(item)}`);
}

function openStagePicker(id) {
  if (locateItem(id)) return showItemOrder(id);
  const item = itemsById.get(id);
  if (!item) return;
  openModal('add-to-stage', item.name, `<p>Choose where to add this purchase.</p>
    <div class="dialog-actions">${STAGES.map((label, stage) =>
      `<button type="button" class="button outline" data-action="choose-add-stage" data-stage="${stage}" data-id="${id}">${label}</button>`).join('')}</div>`);
}

function showItemOrder(id) {
  const location = locateItem(id);
  if (!location) return;
  const { stage, index } = location;
  const name = itemsById.get(id)?.name ?? build.stages[stage][index].name;
  openModal('item-order', name || 'Unavailable item', `
    <label for="move-stage">Move to stage</label>
    <select id="move-stage">${STAGES.map((label, target) =>
      `<option value="${target}" ${target === stage ? 'selected' : ''}>${label}</option>`).join('')}</select>
    <div class="dialog-actions order-actions">
      <button type="button" class="button outline" data-action="shift-item" data-offset="-1" ${index === 0 ? 'disabled' : ''}>Move earlier</button>
      <button type="button" class="button outline" data-action="shift-item" data-offset="1" ${index === build.stages[stage].length - 1 ? 'disabled' : ''}>Move later</button>
      <button type="button" class="button danger" data-action="remove-item">Remove item</button>
    </div>`, { id });
  $('move-stage').addEventListener('change', (event) => changeItem('stage', Number(event.target.value)));
}

function changeItem(action, value) {
  const { id } = modalData;
  const { stage, index } = locateItem(id);
  if (action === 'stage' && build.stages[value].length >= 60) {
    $('move-stage').value = stage;
    announce('That stage has reached 60 items.');
    return;
  }
  const [entry] = build.stages[stage].splice(index, 1);
  if (action === 'stage') build.stages[value].push(entry);
  if (action === 'shift') build.stages[stage].splice(index + value, 0, entry);
  saveDraft();
  renderStages();
  renderCatalog();
  if (action === 'remove') {
    $('modal').close();
    $('stages').querySelector(`[data-stage="${stage}"]`)?.focus({ preventScroll: true });
    announce(`Removed ${entry.name}.`);
    return;
  }
  showItemOrder(id);
  if (action === 'shift') $('modal').querySelector(`[data-offset="${value}"]:enabled`)?.focus();
}

function addAbility(id) {
  const ability = currentHero()?.abilities.find((entry) => entry.id === id);
  if (!ability) return;
  build.abilityOrder.push(entityRef(ability));
  saveDraft();
  renderAbilities();
  $('abilities').querySelector(`[data-action="ability"][data-id="${id}"]`)?.focus({ preventScroll: true });
}

function showAbilityStats(id, rank) {
  const hero = currentHero();
  const ability = hero?.abilities.find((entry) => entry.id === id);
  if (!ability) return;
  const { stage, earned } = scenario();
  const owned = (purchasePlan.snapshots[stage]?.owned ?? []).map((itemId) => itemsById.get(itemId)).filter(Boolean);
  const plannedRanks = abilitySteps(build.abilityOrder, hero.abilities)
    .filter((step) => step.id === id).map((step) => step.rank ?? 0);
  const selected = Number.isInteger(rank) ? rank : Math.max(0, ...plannedRanks);
  const updating = $('modal').open && modalKind === 'ability-details';
  openModal('ability-details', ability.name, abilityDetails(ability, selected,
    calculateStats(hero, owned, earned ?? 0), calculateStats(hero)));
  if (updating) $('modal').querySelector(`[data-rank="${selected}"]`)?.focus();
}

function moveAbility(source, index) {
  if (!build.abilityOrder[source] || index < 0 || index === source) return;
  const [entry] = build.abilityOrder.splice(source, 1);
  build.abilityOrder.splice(index, 0, entry);
  saveDraft();
  renderAbilities();
  announce(`Moved ${entry.name} to step ${index + 1}.`);
}

function showAbilityOrder(index) {
  const entry = build.abilityOrder[index];
  if (!entry) return;
  openModal('ability-order', entry.name || 'Ability step', `<p>Step ${index + 1} of ${build.abilityOrder.length}</p>
    <div class="dialog-actions order-actions">
      <button type="button" class="button outline" data-action="shift-ability" data-offset="-1" ${index === 0 ? 'disabled' : ''}>Move earlier</button>
      <button type="button" class="button outline" data-action="shift-ability" data-offset="1" ${index === build.abilityOrder.length - 1 ? 'disabled' : ''}>Move later</button>
      <button type="button" class="button danger" data-action="remove-ability">Remove step</button>
    </div>`, { index });
}

function plannerDrop(kind, value, target) {
  let index = target.index + (target.after ? 1 : 0);
  if (kind === 'ability') {
    if (value < index) index--;
    moveAbility(value, index);
    return;
  }
  const location = locateItem(value);
  if (location?.stage === target.stage && location.index < index) index--;
  const item = location ? build.stages[location.stage][location.index] : itemsById.get(value);
  if (!item || !placePurchase(build.stages, entityRef(item), target.stage, index)) return;
  saveDraft();
  setStage(target.stage);
  renderCatalog();
  announce(`${location ? 'Moved' : 'Added'} ${item.name} to ${STAGES[target.stage].toLowerCase()}.`);
}

function saveBuild() {
  const id = activeId ?? crypto.randomUUID();
  const next = [{ id, updated: new Date().toISOString(), build: cleanBuild(build) },
    ...builds.filter((entry) => entry.id !== id)];
  if (!store('library', next)) {
    announce('Browser storage is unavailable. Use Share build to keep a copy.');
    return;
  }
  builds = next;
  activeId = id;
  saveDraft();
  renderLibraryCount();
  announce(`Saved ${displayName()}.`);
}

function showLibrary() {
  openModal('library', 'My builds', builds.length ? `<div class="saved-builds">${builds.map((entry, index) => `
    <div class="saved-row">
      <button class="saved-open" type="button" data-action="open-saved" data-index="${index}">
        <strong>${escape(displayName(entry.build))}</strong>
        <small>${escape(entry.build.hero?.name ?? 'Hero unavailable')} · ${escape(new Date(entry.updated).toLocaleDateString())}</small>
      </button>
      ${iconButton('delete-saved', `Delete ${displayName(entry.build)}`, '×', `data-index="${index}"`)}
    </div>`).join('')}</div>` : '<p>Saved builds appear here. They’re stored in this browser.</p>');
}

function replaceBuild(next, id = null) {
  build = next;
  activeId = id;
  $('modal').close();
  renderBuild();
  saveDraft();
}

function confirmReplace(next, id) {
  const saved = builds.find((entry) => entry.id === activeId);
  const hasChanges = build.name || build.notes || build.stages.some((stage) => stage.length) || build.abilityOrder.length;
  if (hasChanges && JSON.stringify(saved?.build) !== JSON.stringify(build)) {
    openModal('replace', 'Replace this draft?', `<p>The current draft has unsaved changes.</p>
      <div class="dialog-actions">
        <button class="button outline" type="button" data-action="close">Keep editing</button>
        <button class="button primary" type="button" data-action="replace">Replace draft</button>
      </div>`, { next, id });
    return;
  }
  replaceBuild(next, id);
}

function deleteSaved(index) {
  const entry = builds[index];
  if (modalKind !== 'delete') {
    openModal('delete', 'Delete saved build?', `<p>${escape(displayName(entry.build))} will be removed from this browser’s saved builds.</p>
      <div class="dialog-actions">
        <button class="button outline" type="button" data-action="library">Cancel</button>
        <button class="button danger" type="button" data-action="delete-saved" data-index="${index}">Delete build</button>
      </div>`);
    return;
  }
  const next = builds.filter((saved) => saved.id !== entry.id);
  if (!store('library', next)) {
    announce('Couldn’t update browser storage.');
    return;
  }
  builds = next;
  if (activeId === entry.id) {
    activeId = null;
    saveDraft();
  }
  renderLibraryCount();
  showLibrary();
}

function showShare() {
  const url = new URL(location.href);
  url.hash = shareHash(build);
  openModal('share', 'Share build', `<p>Anyone with this link can open and edit a copy of your build.</p>
    <label for="share-url">Build link</label>
    <div class="copy-row">
      <input id="share-url" type="url" value="${escape(url.href)}" readonly autofocus>
      <button type="button" class="button primary" data-action="copy">Copy link</button>
    </div><p id="copy-feedback" role="status"></p>`);
  $('share-url').select();
}

async function copyLink() {
  const field = $('share-url');
  try {
    await navigator.clipboard.writeText(field.value);
    $('copy-feedback').textContent = 'Link copied.';
  } catch {
    field.focus();
    field.select();
    $('copy-feedback').textContent = 'Link selected. Copy it with your browser’s copy shortcut.';
  }
}

const actions = {
  new: () => confirmReplace(emptyBuild(build.hero)),
  retry: loadCatalog,
  heroes: showHeroes,
  'pick-hero': (element) => pickHero(Number(element.dataset.id)),
  'browse-stage': (element) => {
    setStage(Number(element.dataset.stage));
    $('catalog').scrollIntoView({ block: 'start' });
    if (!matchMedia('(pointer: coarse)').matches) $('item-search').focus({ preventScroll: true });
  },
  jump: (element) => $(element.dataset.target)?.scrollIntoView({
    block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
  }),
  'stage-picker': (element) => openStagePicker(Number(element.dataset.id)),
  'choose-add-stage': (element) => {
    setStage(Number(element.dataset.stage));
    $('modal').close();
    addItem(Number(element.dataset.id));
  },
  'add-item': (element) => addItem(Number(element.dataset.id)),
  details: (element) => showDetails(Number(element.dataset.id)),
  'edit-item': (element) => showItemOrder(Number(element.dataset.id)),
  'shift-item': (element) => changeItem('shift', Number(element.dataset.offset)),
  'remove-item': () => changeItem('remove'),
  ability: (element) => addAbility(Number(element.dataset.id)),
  'ability-details': (element) => showAbilityStats(Number(element.dataset.id),
    element.dataset.rank == null ? undefined : Number(element.dataset.rank)),
  'edit-ability': (element) => showAbilityOrder(Number(element.dataset.id)),
  'shift-ability': (element) => {
    const index = modalData.index + Number(element.dataset.offset);
    moveAbility(modalData.index, index);
    showAbilityOrder(index);
  },
  'remove-ability': () => {
    build.abilityOrder.splice(modalData.index, 1);
    saveDraft();
    renderAbilities();
    $('modal').close();
    $('abilities').querySelector('button')?.focus({ preventScroll: true });
  },
  'undo-ability': () => {
    build.abilityOrder.pop();
    renderAbilities();
    saveDraft();
  },
  save: saveBuild,
  library: showLibrary,
  'open-saved': (element) => {
    const entry = builds[Number(element.dataset.index)];
    if (entry) confirmReplace(cleanBuild(entry.build), entry.id);
  },
  'delete-saved': (element) => deleteSaved(Number(element.dataset.index)),
  replace: () => replaceBuild(modalData.next, modalData.id),
  share: showShare,
  copy: copyLink,
  close: () => $('modal').close()
};

document.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (button && button.getAttribute('aria-disabled') !== 'true') actions[button.dataset.action]?.(button);
});
$('categories').addEventListener('click', (event) => {
  const button = event.target.closest('button[data-category]');
  if (!button) return;
  catalogState.category = button.dataset.category;
  $('categories').querySelectorAll('button').forEach((item) => item.setAttribute('aria-pressed', item === button));
  $('item-list').scrollTop = 0;
  renderCatalog();
});
for (const id of ['item-search', 'tier-filter']) {
  $(id).addEventListener('input', () => {
    $('item-list').scrollTop = 0;
    renderCatalog();
  });
}
$('add-stage').addEventListener('change', (event) => setStage(Number(event.target.value)));
$('analysis-stage').addEventListener('change', renderBuildStats);
$('earned-souls').addEventListener('input', renderBuildStats);
$('build-name').addEventListener('input', (event) => {
  build.name = event.target.value;
  saveDraft();
});
$('notes').addEventListener('input', (event) => {
  build.notes = event.target.value;
  saveDraft();
});
$('modal').addEventListener('click', (event) => {
  if (event.target !== $('modal')) return;
  const rect = $('modal').getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
    $('modal').close();
  }
});
window.addEventListener('hashchange', () => {
  const candidate = readShare(location.hash);
  if (!candidate) return;
  build = candidate;
  activeId = null;
  renderBuild();
});

renderBuild();
enablePlannerDrag(plannerDrop);
loadCatalog();
if (!shared && location.hash.startsWith('#build=')) announce('This build link could not be opened.');
