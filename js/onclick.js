(() => {
  if (!window.HTMLDialogElement) return;
  const selector = '.catalog-photos > a, .ax-photo > a, .ax-source > a, img.photo';
  const targets = [...document.querySelectorAll(selector)].filter(el =>
    el.matches('a') || !el.closest('a,button'));
  if (!targets.length) return;

  const viewer = document.createElement('dialog');
  viewer.className = 'image-viewer';
  viewer.setAttribute('aria-label', 'Просмотр изображения');
  const icon = path => '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + path + '"/></svg>';
  viewer.innerHTML = `
    <div class="viewer-top">
      <span class="viewer-caption"></span>
      <button class="viewer-close" type="button" aria-label="Закрыть просмотр" title="Закрыть (Esc)" autofocus>${icon('M5 5l14 14M19 5L5 19')}</button>
    </div>
    <div class="viewer-stage"><img alt="" draggable="false"><span role="alert" hidden>Не удалось загрузить изображение</span></div>
    <div class="viewer-tools">
      <div class="viewer-pager" role="group" aria-label="Листать изображения">
      <button class="viewer-prev" type="button" aria-label="Предыдущее изображение">${icon('M15 5l-7 7 7 7')}</button>
      <span class="viewer-count" aria-live="polite"></span>
      <button class="viewer-next" type="button" aria-label="Следующее изображение">${icon('M9 5l7 7-7 7')}</button>
      </div>
      <div class="viewer-scale" role="group" aria-label="Масштаб">
        <button class="viewer-minus" type="button" aria-label="Уменьшить" title="Уменьшить (−)">${icon('M5 12h14')}</button>
        <input type="range" min="100" max="1600" step="1" value="100" aria-label="Масштаб изображения" title="Масштаб изображения">
        <button class="viewer-plus" type="button" aria-label="Увеличить" title="Увеличить (+)">${icon('M5 12h14M12 5v14')}</button>
        <span class="viewer-percent">100%</span>
        <button class="viewer-fit" type="button" aria-label="Показать целиком" title="Показать целиком (0)">${icon('M9 4H4v5M15 4h5v5M4 15v5h5M20 15v5h-5')}</button>
      </div>
    </div>`;
  document.body.append(viewer);
  const get = selector => viewer.querySelector(selector);
  const stage = get('.viewer-stage');
  const image = get('img');
  const slider = get('.viewer-scale input');
  const percent = get('.viewer-percent');
  const plus = get('.viewer-plus');
  const minus = get('.viewer-minus');
  const fit = get('.viewer-fit');
  const count = get('.viewer-count');
  const prev = get('.viewer-prev');
  const next = get('.viewer-next');
  const close = get('.viewer-close');
  let items, index, opener;
  const max = Number(slider.max) / 100;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const pointers = new Map();
  let focalPoint;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  let scale = 1, x = 0, y = 0, goal = 1, frame = 0, ready = false;
  let gesture;

  function draw() {
    // Keep the entire original footprint covered even at the edges of a drawing.
    const dx = image.offsetWidth * (scale - 1) / 2;
    const dy = image.offsetHeight * (scale - 1) / 2;
    x = clamp(x, -dx, dx);
    y = clamp(y, -dy, dy);
    image.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + scale + ')';
    const value = Math.round(scale * 100);
    percent.textContent = value + '%';
    slider.value = value;
    slider.setAttribute('aria-valuetext', percent.textContent);
    slider.style.setProperty('--progress', (scale - 1) * 100 / (max - 1) + '%');
    stage.classList.toggle('zoomed', scale > 1);
    slider.disabled = !ready;
    minus.disabled = fit.disabled = !ready || scale === 1;
    plus.disabled = !ready || scale === max;
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    goal = scale;
  }
  function point(e) {
    const rect = stage.getBoundingClientRect();
    return { x: e.clientX - rect.left - rect.width / 2, y: e.clientY - rect.top - rect.height / 2 };
  }
  function project(s, anchor, dest = anchor) {
    const ratio = s / scale;
    x = dest.x + (x - anchor.x) * ratio;
    y = dest.y + (y - anchor.y) * ratio;
    scale = s;
    draw();
  }
  function zoomTo(s, anchor = {x: 0, y: 0}, animate = true) {
    if (!ready) return;
    focalPoint = anchor;
    goal = clamp(s, 1, max);
    if (animate && !reduced.matches && frame) return;
    let previous = performance.now();
    function tick(now) {
      const step = 1 - Math.exp(-Math.max(1, now - previous) / 48);
      previous = now;
      if (Math.abs(goal - scale) < 0.003) {
        project(goal, focalPoint);
        frame = 0;
      } else {
        project(scale + (goal - scale) * step, focalPoint);
        frame = requestAnimationFrame(tick);
      }
    }
    if (animate && !reduced.matches) frame = requestAnimationFrame(tick);
    else {
      cancelAnimationFrame(frame);
      frame = 0;
      project(goal, anchor);
    }
  }
  plus.onclick = () => zoomTo(goal * 1.25);
  minus.onclick = () => zoomTo(goal / 1.25);
  fit.onclick = () => zoomTo(1);
  slider.oninput = () => zoomTo(slider.valueAsNumber / 100, undefined, false);
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    if (!ready || pointers.size) return;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? stage.clientHeight : 1;
    const delta = clamp(e.deltaY * unit, -300, 300);
    zoomTo(goal * Math.exp(-delta * (e.ctrlKey ? 0.009 : 0.0018)), point(e));
  }, {passive:false});
  new ResizeObserver(() => { if (viewer.open) draw(); }).observe(stage);

  function show(n) {
    index = (n + items.length) % items.length;
    const target = items[index];
    const source = target.querySelector('img') || target;
    stop();
    pointers.clear();
    stage.classList.remove('dragging');
    ready = false;
    scale = goal = 1;
    x = y = 0;
    draw();
    image.hidden = false;
    get('[role=alert]').hidden = true;
    image.alt = source.alt || 'Фото';
    get('.viewer-caption').textContent = image.alt;
    count.textContent = (index + 1) + ' / ' + items.length;
    get('.viewer-pager').hidden = items.length < 2;
    image.src = target.href || source.currentSrc || source.src;
  }
  image.onload = () => { ready = true; draw(); };
  image.onerror = () => {
    image.hidden = true;
    get('[role=alert]').hidden = false;
  };
  function open(el) {
    opener = el;
    const group = el.closest('.catalog-photos, .ax-photo');
    if (group) items = [...group.querySelectorAll('a')];
    else if (el.matches('img.photo:not(.qr-code)')) {
      items = targets.filter(t => t.matches('img.photo:not(.qr-code)') && t.getClientRects().length);
    } else items = [el];
    if (!items.includes(el)) items = [el];
    show(items.indexOf(el));
    viewer.showModal();
  }
  for (const target of targets) {
    target.setAttribute('aria-haspopup', 'dialog');
    if (target.matches('img')) {
      target.tabIndex = 0;
      target.setAttribute('role', 'button');
      target.setAttribute('aria-label', 'Увеличить — ' + (target.alt || 'фотография'));
      target.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open(target);
        }
      });
    }
    target.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      open(target);
    });
  }
  close.onclick = () => viewer.close();
  viewer.onclick = e => {
    if (e.target === viewer) viewer.close();
  };
  viewer.onclose = () => {
    stop();
    pointers.clear();
    opener.focus({preventScroll:true});
  };
  prev.onclick = () => show(index - 1);
  next.onclick = () => show(index + 1);
  viewer.onkeydown = e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === '+' || e.key === '=') plus.click();
    else if (e.key === '-') minus.click();
    else if (e.key === '0') fit.click();
    else if (e.target === slider) return;
    else if (e.key === 'ArrowLeft' && items.length > 1) show(index - 1);
    else if (e.key === 'ArrowRight' && items.length > 1) show(index + 1);
    else return;
    e.preventDefault();
  };

  function pair() {
    const [a, b] = pointers.values();
    return {
      center: {x:(a.x + b.x)/2, y:(a.y + b.y)/2},
      distance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y))
    };
  }
  stage.onpointerdown = e => {
    if (e.button !== 0 || pointers.size >= 2) return;
    stop();
    stage.setPointerCapture(e.pointerId);
    const start = point(e);
    pointers.set(e.pointerId, start);
    if (pointers.size === 1) {
      gesture = {start, onImage:e.target === image, moved:false, pinch:false};
    } else {
      gesture.pinch = true;
    }
  };
  stage.onpointermove = e => {
    const old = pointers.get(e.pointerId);
    if (!old || !ready) return;
    const pos = point(e);
    if (pointers.size === 2) {
      const before = pair();
      pointers.set(e.pointerId, pos);
      const after = pair();
      goal = clamp(scale * after.distance / before.distance, 1, max);
      project(goal, before.center, after.center);
      return;
    }
    const distance = Math.hypot(pos.x - gesture.start.x, pos.y - gesture.start.y);
    if (!gesture.moved && !gesture.pinch && distance < 5) return;
    gesture.moved = true;
    pointers.set(e.pointerId, pos);
    if (scale > 1) {
      stage.classList.add('dragging');
      x += pos.x - old.x;
      y += pos.y - old.y;
      draw();
    }
  };
  stage.onpointerup = e => {
    if (!pointers.delete(e.pointerId) || pointers.size) return;
    stage.classList.remove('dragging');
    if (gesture.pinch) return;
    const pos = point(e);
    const dx = pos.x - gesture.start.x, dy = pos.y - gesture.start.y;
    if (scale === 1 && items.length > 1 && Math.abs(dx) > Math.max(50, Math.abs(dy))) {
      show(index + (dx < 0 ? 1 : -1));
    } else if (!gesture.moved && Math.hypot(dx, dy) < 5) {
      if (!gesture.onImage) viewer.close();
      else zoomTo(scale > 1 ? 1 : 2, pos);
    }
  };
  stage.onlostpointercapture = e => {
    if (pointers.delete(e.pointerId)) {
      gesture.pinch = true;
      stage.classList.remove('dragging');
    }
  };
})();
