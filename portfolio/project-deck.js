const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const wrap = (index, length) => ((index % length) + length) % length;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const ease = progress => progress ** 2 * (3 - 2 * progress);

export function createProjectDeck(root) {
  const stage = root.querySelector('.project-deck-stage');
  const scene = root.querySelector('.project-deck-scene');
  const title = root.querySelector('[data-deck-title]');
  const summary = root.querySelector('[data-deck-summary]');
  const status = root.querySelector('[data-deck-status]');
  const link = root.querySelector('[data-deck-link]');
  const buttons = [...root.querySelectorAll('[data-deck-step]')];
  const slots = Array.from({length: 6}, () => {
    const element = document.createElement('div');
    element.className = 'project-deck-card';
    scene.append(element);
    return {element, project: null};
  });

  let projects = [];
  let position = 0;
  let target = 0;
  let frame = 0;
  let lastTime = 0;
  let wheelTimer = 0;
  let wheelTravel = 0;
  let drag = null;
  let preventClick = false;

  function paint() {
    if (!projects.length) return;
    const front = Math.floor(position);
    const fraction = position - front;
    const advance = ease(clamp((fraction - 0.2) / 0.75, 0, 1));
    const depth = reducedMotion.matches ? 0 : Math.min(3, projects.length - 1);

    for (let offset = -1; offset <= 4; offset++) {
      const virtualIndex = front + offset;
      const slot = slots[wrap(virtualIndex, slots.length)];
      const opacity = offset < 0 ? (depth ? (1 - fraction) * 0.55 : 0)
        : offset > depth ? (offset === depth + 1 && depth ? advance : 0)
        : offset === 0 ? 1 : 1 - Math.max(0, offset - advance) * 0.12;
      slot.element.hidden = !opacity;
      if (!opacity) continue;

      const project = projects[wrap(virtualIndex, projects.length)];
      if (slot.project !== project) {
        slot.project = project;
        const cover = project.cover?.cloneNode(true);
        if (cover?.tagName === 'IMG') {
          cover.draggable = false;
          cover.decoding = 'async';
        }
        slot.element.replaceChildren(cover || document.createTextNode(project.title));
      }
      const fall = fraction <= 0.8 ? -90 * (fraction / 0.8) ** 3
        : -90 + 4 * Math.sin(Math.PI * (fraction - 0.8) / 0.2);
      const angle = offset < 0 ? -90 : offset === 0 ? fall : 0;
      const distance = Math.max(0, offset - advance);
      slot.element.style.transform = `translate3d(0, var(--deck-lift), var(--deck-depth)) rotateX(${angle}deg)`;
      slot.element.style.setProperty('--deck-lift', `calc(var(--deck-gap) * ${-distance * 0.12})`);
      slot.element.style.setProperty('--deck-depth', `calc(var(--deck-gap) * ${-distance})`);
      slot.element.style.opacity = String(opacity);
      slot.element.style.zIndex = String(offset < 0 ? 0 : 6 - offset);
    }
  }

  function describe() {
    if (!projects.length) return;
    const index = wrap(Math.round(target), projects.length);
    const project = projects[index];
    status.textContent = `${index + 1} / ${projects.length}`;
    title.textContent = project.title;
    summary.textContent = project.summary;
    summary.hidden = !project.summary;
    link.hidden = !project.href;
    if (project.href) {
      link.href = project.href;
      link.setAttribute('aria-label', `View ${project.title}`);
    } else {
      link.removeAttribute('href');
    }
  }

  function animate(time) {
    const delta = lastTime ? Math.min(time - lastTime, 32) : 16;
    lastTime = time;
    position += (target - position) * (1 - Math.exp(-delta / 64));
    if (Math.abs(target - position) < 0.003) position = target;
    paint();
    frame = position === target ? 0 : requestAnimationFrame(animate);
    if (!frame) lastTime = 0;
  }

  function move(value, announce = true) {
    target = value;
    if (reducedMotion.matches) {
      cancelAnimationFrame(frame);
      frame = lastTime = 0;
      position = Math.round(target);
      paint();
    } else if (!frame) {
      frame = requestAnimationFrame(animate);
    }
    if (announce) describe();
  }

  function step(direction) {
    if (projects.length < 2) return;
    clearTimeout(wheelTimer);
    wheelTravel = 0;
    move(clamp(Math.round(target) + direction, Math.round(position) - 3, Math.round(position) + 3));
  }

  buttons.forEach(button => button.addEventListener('click', () => step(Number(button.dataset.deckStep))));
  stage.addEventListener('keydown', event => {
    const direction = {ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1, Enter: 1, ' ': 1}[event.key];
    if (projects.length < 2 || !direction) return;
    event.preventDefault();
    step(direction);
  });
  stage.addEventListener('wheel', event => {
    const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
    if (projects.length < 2 || event.ctrlKey || event.metaKey || (!horizontal && document.activeElement !== stage)) return;
    event.preventDefault();
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientHeight : 1;
    const delta = (horizontal ? event.deltaX : event.deltaY) * scale;
    if (reducedMotion.matches) {
      wheelTravel += delta;
      if (Math.abs(wheelTravel) >= 72) step(Math.sign(wheelTravel));
      return;
    }
    move(clamp(target + delta / 210, Math.floor(position) - 2, Math.ceil(position) + 2), false);
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => move(Math.round(target + Math.sign(delta) * 0.22)), 115);
  }, {passive: false});

  stage.addEventListener('pointerdown', event => {
    if (projects.length < 2 || event.button !== 0 || !event.isPrimary) return;
    preventClick = false;
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY, from: Math.round(target),
      distance: Math.min(stage.clientWidth * 0.55, 300), travel: 0, active: false};
  });
  stage.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const x = drag.x - event.clientX;
    const y = drag.y - event.clientY;
    // Touch keeps its vertical page scroll. Mouse/pen can drag either way.
    const travel = event.pointerType !== 'touch' && Math.abs(y) > Math.abs(x) ? y : x;
    if (!drag.active && Math.abs(travel) < 9) return;
    if (!drag.active) {
      clearTimeout(wheelTimer);
      drag.active = true;
      preventClick = true;
      stage.setPointerCapture(event.pointerId);
    }
    drag.travel = travel;
    if (!reducedMotion.matches) move(drag.from + clamp(travel / drag.distance, -2, 2), false);
  });

  function finishDrag(event) {
    if (drag?.id !== event.pointerId) return;
    if (drag.active) {
      const progress = Math.abs(drag.travel) / drag.distance;
      const steps = event.type !== 'pointerup' || Math.abs(drag.travel) < 26 ? 0 : Math.max(1, Math.round(progress));
      move(drag.from + Math.sign(drag.travel) * Math.min(steps, 2));
    }
    drag = null;
  }

  stage.addEventListener('pointerup', finishDrag);
  stage.addEventListener('pointercancel', finishDrag);
  stage.addEventListener('lostpointercapture', finishDrag);
  stage.addEventListener('click', () => {
    if (!preventClick) step(1);
    preventClick = false;
  });
  reducedMotion.addEventListener('change', () => move(Math.round(target)));

  return function setCards(cards) {
    projects = cards.map(card => ({
      title: card.querySelector('h3').textContent,
      summary: card.querySelector('.work-copy > p')?.textContent || '',
      cover: card.querySelector(':scope > img, :scope > .work-cover'),
      href: card.getAttribute('href'),
    }));
    if (!projects.length) return;
    root.hidden = false;
    stage.tabIndex = projects.length > 1 ? 0 : -1;
    for (const button of buttons) button.hidden = projects.length < 2;
    paint();
    describe();
  };
}
