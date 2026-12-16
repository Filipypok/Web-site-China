(() => {
  const panel = document.querySelector('.ax-product');
  if (!panel) return;
  const filters = panel.querySelector('.ax-filters');
  const search = filters.querySelector('input');
  const selects = [...filters.querySelectorAll('select')];
  const rows = [...panel.querySelectorAll('.ax-line')];
  // Keep the detail cell aligned when the two secondary columns disappear.
  function fitDetails() {
    const span = panel.querySelector('thead .ax-wide').offsetWidth ? 6 : 4;
    for (const row of rows) {
      const cell = row.nextElementSibling.cells[0];
      if (cell.colSpan !== span) cell.colSpan = span;
    }
  }
  fitDetails();
  new ResizeObserver(fitDetails).observe(panel);
  const tabs = panel.querySelector('.ax-tabs');
  const photos = panel.querySelectorAll('.ax-photo > a');
  if (tabs) {
    tabs.hidden = false;
    [...tabs.children].forEach((tab, i) => {
      tab.onclick = () => {
        photos.forEach((photo, j) => {
          photo.hidden = i !== j;
          tabs.children[j].setAttribute('aria-pressed', String(i === j));
        });
      };
    });
  }

  const request = document.createElement('div');
  request.className = 'ax-request';
  request.innerHTML = `<div class="ax-head"><h3>Расчёт поставки</h3><button type="button" class="ax-cancel">Закрыть</button></div>
    <div class="ax-fields">
      <label>Количество, шт.<input type="number" value="1" min="1" max="99999" required></label>
      <label>Город доставки<input maxlength="70" placeholder="Например, Екатеринбург"></label>
    </div>
    <textarea readonly aria-label="Текст запроса" rows="4"></textarea>
    <div class="ax-head"><a class="ax-cta">Перейти к заявке →</a><button type="button" class="ax-copy">Скопировать запрос</button></div>
    <span role="status"></span>`;
  const [qty, city] = request.querySelectorAll('input');
  const draft = request.querySelector('textarea');
  const next = request.querySelector('a');
  const copy = request.querySelector('.ax-copy');
  const status = request.querySelector('[role=status]');
  let product = '', current = null, trigger;
  const normalize = value => value.toLowerCase().replace(/[^a-zа-яё0-9]/gi, '');
  const quote = () => '/writing.html?' + new URLSearchParams({
    product, quantity: qty.value + ' шт.', city: city.value.trim()
  });

  // The existing mobile bar and contact links are inserted by order.js at DOMContentLoaded.
  const defaults = new Map();
  function syncOrder(value) {
    const name = document.querySelector('.order-product');
    const contacts = document.querySelectorAll('.order-box a, .order-bar a, .order-product');
    for (const link of contacts) {
      if (!defaults.has(link)) defaults.set(link, link === name ? link.textContent : link.href);
      const initial = defaults.get(link);
      if (link === name) { link.textContent = value || initial; continue; }
      const url = new URL(initial);
      if (value) {
        if (url.pathname === '/writing.html') { link.href = quote(); continue; }
        if (url.hostname === 'wa.me' || url.hostname === 't.me') url.searchParams.set('text', 'Прошу рассчитать поставку. ' + value);
        if (url.protocol === 'mailto:') url.searchParams.set('subject', 'Заказ — ' + value);
      }
      link.href = url.href;
    }
  }
  function update() {
    const valid = qty.validity.valid;
    const value = product + ', ' + qty.value + ' шт.' + (city.value.trim() ? ' Город доставки — ' + city.value.trim() + '.' : '');
    draft.value = valid ? 'Прошу указать цену, комплектацию и срок поставки. ' + value : '';
    if (valid) next.href = quote();
    else next.removeAttribute('href');
    next.setAttribute('aria-disabled', String(!valid));
    copy.disabled = !valid;
    status.textContent = valid ? '' : 'Введите целое количество от 1 до 99 999.';
    syncOrder(valid ? value : product);
  }
  qty.oninput = city.oninput = update;
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(draft.value);
      status.textContent = 'Запрос скопирован';
    } catch {
      draft.select();
      status.textContent = 'Текст выделен. Скопируйте его вручную.';
    }
  };
  request.querySelector('.ax-cancel').onclick = () => {
    request.remove();
    syncOrder(product);
    trigger.focus();
  };
  function toggle(row, open) {
    const button = row.querySelector('button');
    row.nextElementSibling.hidden = !open;
    row.classList.toggle('ax-selected',open);
    button.setAttribute('aria-expanded',String(open));
    button.textContent = open ? 'Скрыть −' : 'Открыть +';
  }
  function select(row) {
    if (current) toggle(current,false);
    request.remove();
    current = row;
    product = '';
    if (row) {
      toggle(row,true);
      trigger = row.nextElementSibling.querySelector('a');
      product = new URL(trigger.href).searchParams.get('product');
    }
    syncOrder(product);
  }
  for (const row of rows) {
    toggle(row,false);
    row.querySelector('button').onclick = () => select(row === current ? null : row);
    row.nextElementSibling.querySelector('a').onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      trigger.after(request);
      update();
      qty.focus({preventScroll:true});
      request.scrollIntoView({block:'nearest'});
    };
  }
  function filter() {
    select(null);
    const query = normalize(search.value);
    let count = 0;
    for (const row of rows) {
      const match = normalize(row.dataset.code).includes(query) ||
        [...row.nextElementSibling.querySelectorAll('dd')].some(cell => normalize(cell.textContent).includes(query));
      row.hidden = !match || selects.some(s => s.value && row.dataset[s.name] !== s.value);
      if (!row.hidden) count++;
    }
    panel.querySelector('.ax-count').textContent = 'Найдено ' + count + ' из ' + rows.length;
    panel.querySelector('.ax-empty').hidden = count !== 0;
  }
  filters.hidden = false;
  filters.oninput = filter;
  filters.querySelector('button').onclick = () => {
    search.value = '';
    selects.forEach(s => s.value = '');
    filter();
    search.focus();
  };
  panel.classList.add('ax-ready');
  filter();
  document.addEventListener('DOMContentLoaded', () => {
    const code = new URLSearchParams(location.search).get('model');
    const row = rows.find(r => normalize(r.dataset.code) === normalize(code || ''));
    if (row) {
      search.value = row.dataset.code;
      filter();
      select(row);
    }
  });
})();
