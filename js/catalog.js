(() => {
  const panel = document.getElementById('models');
  if (!panel) return;
  const items = [...document.querySelectorAll('[data-catalog-item]')];
  const form = panel.querySelector('.catalog-tools');
  const field = form.querySelector('input');
  const status = form.querySelector('output');
  const choices = [];
  const normalize = value => value.toLowerCase().replace(/[^a-zа-яё0-9]/g, '');
  const labels = items.map(item => [...item.querySelectorAll('th,td,h2,h3')]
    .map(cell => normalize(cell.firstChild?.textContent || '')));
  const compare = panel.querySelector('.catalog-compare');
  function filter() {
    const query = normalize(field.value);
    let count = 0;
    items.forEach((item, index) => {
      const shown = (!compare?.checked || choices[index].checked) &&
        (!query || labels[index].some(label => label.includes(query)));
      item.hidden = !shown;
      if (shown) count++;
    });
    status.textContent = count ? 'Показано ' + count + ' из ' + items.length : 'Совпадений нет. Сбросьте фильтр.';
  }
  if (compare) {
    for (const item of items) {
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.setAttribute('aria-label', 'Сравнить ' + item.querySelector('a').getAttribute('aria-label').replace('Запросить ', ''));
      checkbox.addEventListener('change', filter);
      choices.push(checkbox);
      item.querySelector('th').prepend(checkbox);
    }
    compare.addEventListener('change', () => {
      if (compare.checked) field.value = '';
      filter();
    });
  }
  field.addEventListener('input', filter);
  form.querySelector('button').addEventListener('click', () => {
    field.value = '';
    if (compare) compare.checked = false;
    choices.forEach(input => input.checked = false);
    filter();
    field.focus();
  });
  const model = new URLSearchParams(location.search).get('model');
  if (model && items.some(item => normalize(item.dataset.code || '') === normalize(model))) field.value = model;
  form.hidden = false;
  filter();
})();
