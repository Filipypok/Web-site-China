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
    <div class="viewer-stage"><img alt=""><span role="alert" hidden>Не удалось загрузить изображение</span></div>
    <div class="viewer-tools">
      <button class="viewer-prev" type="button" aria-label="Предыдущее изображение">${icon('M15 5l-7 7 7 7')}</button>
      <span class="viewer-count" aria-live="polite"></span>
      <button class="viewer-next" type="button" aria-label="Следующее изображение">${icon('M9 5l7 7-7 7')}</button>
      <button class="viewer-zoom" type="button"></button>
    </div>`;
  document.body.append(viewer);
  const get = selector => viewer.querySelector(selector);
  const stage = get('.viewer-stage');
  const image = get('img');
  const zoom = get('.viewer-zoom');
  const count = get('.viewer-count');
  const prev = get('.viewer-prev');
  const next = get('.viewer-next');
  const close = get('.viewer-close');
  let items, index, opener, start;

  function setZoom(on) {
    zoom.setAttribute('aria-pressed', String(on));
    zoom.setAttribute('aria-label', on ? 'Уместить целиком' : 'Увеличить изображение');
    zoom.innerHTML = icon('M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6M7 10h6' + (on ? '' : 'M10 7v6'));
    const rect = image.getBoundingClientRect();
    stage.classList.toggle('zoomed', on);
    if (on) {
      image.style.width = Math.round(rect.width * 2.5) + 'px';
      stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) / 2;
      stage.scrollTop = (stage.scrollHeight - stage.clientHeight) / 2;
    } else {
      image.style.removeProperty('width');
      stage.scrollTo(0, 0);
    }
  }

  function show(n) {
    index = (n + items.length) % items.length;
    const target = items[index];
    const source = target.querySelector('img') || target;
    setZoom(false);
    zoom.disabled = true;
    image.hidden = false;
    get('[role=alert]').hidden = true;
    image.alt = source.alt || 'Фото';
    get('.viewer-caption').textContent = image.alt;
    count.textContent = (index + 1) + ' / ' + items.length;
    prev.hidden = next.hidden = count.hidden = items.length < 2;
    image.src = target.href || source.currentSrc || source.src;
  }
  image.onload = () => { zoom.disabled = false; };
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
    if (e.target === viewer || e.target === stage) viewer.close();
  };
  viewer.onclose = () => {
    start = null;
    opener.focus({ preventScroll: true });
  };
  prev.onclick = () => show(index - 1);
  next.onclick = () => show(index + 1);
  zoom.onclick = image.onclick = () => {
    if (!zoom.disabled) setZoom(!stage.classList.contains('zoomed'));
  };
  viewer.onkeydown = e => {
    if (stage.classList.contains('zoomed') || items.length < 2) return;
    if (e.key === 'ArrowLeft') show(index - 1);
    if (e.key === 'ArrowRight') show(index + 1);
  };
  stage.addEventListener('touchstart', e => {
    start = e.touches.length === 1 && !stage.classList.contains('zoomed') ? e.touches[0] : null;
  }, {passive:true});
  stage.addEventListener('touchend', e => {
    if (!start || items.length < 2) return;
    const dx = start.clientX - e.changedTouches[0].clientX;
    const dy = start.clientY - e.changedTouches[0].clientY;
    if (Math.abs(dx) > Math.max(50, Math.abs(dy))) show(index + (dx > 0 ? 1 : -1));
    start = null;
  }, {passive:true});
})();
