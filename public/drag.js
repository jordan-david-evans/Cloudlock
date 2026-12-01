// Move controls are also ordinary buttons, so a tap or keyboard action opens
// the corresponding move menu.
export function enablePlannerDrag(onDrop) {
  let drag;
  let frame;
  let pointerClick;
  const rail = document.querySelector('#drop-rail');

  function findDrop(x, y) {
    const element = document.elementFromPoint(x, y);
    if (drag.kind === 'ability') {
      const row = element?.closest('[data-ability-step]');
      if (row) return { element: row, index: Number(row.dataset.abilityStep),
        after: x > row.getBoundingClientRect().left + row.offsetWidth / 2 };
      const path = element?.closest('#ability-path');
      return path && { element: path, index: path.children.length, after: false };
    }
    const target = element?.closest('[data-drop-stage]');
    if (!target) return null;
    const row = element.closest('[data-item-step]');
    if (row) return { element: row, stage: Number(target.dataset.dropStage), index: Number(row.dataset.itemStep),
      after: y > row.getBoundingClientRect().top + row.offsetHeight / 2 };
    const first = target.querySelector('[data-item-step]');
    const atTop = first && y < first.getBoundingClientRect().top;
    return { element: target, stage: Number(target.dataset.dropStage),
      index: atTop ? 0 : Number(target.dataset.dropCount), after: false };
  }

  function showTarget(target) {
    if (drag.target?.element === target?.element && drag.target?.after === target?.after &&
      drag.target?.index === target?.index) return;
    if (drag.target) delete drag.target.element.dataset.dropTarget;
    drag.target = target;
    if (!target) return;
    target.element.dataset.dropTarget = target.element.matches('[data-item-step],[data-ability-step]')
      ? (target.after ? 'after' : 'before') : 'inside';
  }

  function scrollIfNeeded(x, y) {
    const under = document.elementFromPoint(x, y);
    if (under?.closest('#drop-rail')) return;
    const scrollBox = under?.closest('#item-list');
    if (scrollBox && scrollBox.scrollHeight > scrollBox.clientHeight) {
      const rect = scrollBox.getBoundingClientRect();
      if (y < rect.top + 36) scrollBox.scrollTop -= 12;
      else if (y > rect.bottom - 36) scrollBox.scrollTop += 12;
    }
    const distance = 76;
    if (y < distance) window.scrollBy(0, Math.max(-24, (y - distance) / 3));
    else if (y > window.innerHeight - distance) window.scrollBy(0, Math.min(24, (y - window.innerHeight + distance) / 3));
  }

  function renderDrag() {
    if (!drag?.ghost) return;
    const { x, y } = drag;
    drag.ghost.style.transform = `translate3d(${Math.max(8, Math.min(x + 14, window.innerWidth - drag.ghost.offsetWidth - 8))}px, ${Math.max(5, y - 48)}px, 0)`;
    scrollIfNeeded(x, y);
    showTarget(findDrop(x, y));
    frame = requestAnimationFrame(renderDrag);
  }

  function startDrag() {
    if (drag.pointerType !== 'touch') drag.handle.setPointerCapture(drag.pointerId);
    drag.ghost = document.createElement('div');
    drag.ghost.className = 'drag-ghost';
    drag.ghost.textContent = drag.handle.dataset.dragLabel;
    drag.row.classList.add('drag-source');
    document.body.classList.add('planner-dragging');
    if (drag.kind !== 'ability') rail.hidden = false;
    document.body.append(drag.ghost);
    frame = requestAnimationFrame(renderDrag);
  }

  function endDrag(event, dropped) {
    if (!drag || event?.pointerId !== drag.pointerId) return;
    const state = drag;
    const target = state.ghost && dropped && findDrop(event.clientX, event.clientY);
    const touchTap = !state.ghost && dropped && state.pointerType === 'touch' &&
      state.handle.contains(document.elementFromPoint(event.clientX, event.clientY));
    if (state.ghost || touchTap) pointerClick = { handle: state.handle, expires: performance.now() + 450 };
    if (state.ghost) {
      cancelAnimationFrame(frame);
      showTarget(null);
      state.ghost.remove();
      state.row.classList.remove('drag-source');
      rail.hidden = true;
      document.body.classList.remove('planner-dragging');
    }
    drag = null;
    if (target) onDrop(state.kind, state.value, target);
    if (touchTap) state.handle.click();
  }

  document.addEventListener('pointerdown', (event) => {
    const handle = event.target.closest('[data-drag-kind]');
    if (!handle || drag || !event.isPrimary || event.button !== 0) return;
    drag = {
      handle, row: handle.closest('li,.catalog-item'), kind: handle.dataset.dragKind,
      value: Number(handle.dataset.dragValue), pointerId: event.pointerId, pointerType: event.pointerType,
      startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY
    };
  });
  document.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (!drag.ghost && Math.hypot(drag.x - drag.startX, drag.y - drag.startY) >= 7) startDrag();
    if (drag.ghost) event.preventDefault();
  });
  document.addEventListener('pointerup', (event) => endDrag(event, true));
  document.addEventListener('pointercancel', (event) => endDrag(event, false));
  document.addEventListener('lostpointercapture', (event) => endDrag(event, false));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && drag?.ghost) endDrag({ pointerId: drag.pointerId }, false);
  });
  document.addEventListener('click', (event) => {
    if (!event.isTrusted || !event.detail || performance.now() > (pointerClick?.expires ?? 0) ||
      event.target.closest('button') !== pointerClick?.handle) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    pointerClick = null;
  }, true);
}
