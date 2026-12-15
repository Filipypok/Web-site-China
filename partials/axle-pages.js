const catalog = require('./axles');
const path = require('node:path');
const fmt = v => v == null ? 'Уточнить' : typeof v === 'number' ? String(v).replace('.',',') : v;
const target = slug => '/trailer-axle/' + slug + '.html';
const range = values => {
  const valid = values.filter(Boolean);
  return [...new Set([Math.min(...valid), Math.max(...valid)])].map(fmt).join('–');
};
function thumb(slug) {
  const ext = slug.startsWith('nemetskiy') ? '.png' : '.jpg';
  return '/img/trailer-axle/' + slug + ext;
}
function picker(name, field, rows) {
  const values = [...new Set(rows.map(r => r[field]).filter(Boolean))].sort((a,b)=>a-b);
  if (values.length < 2) return '';
  return `<label>${name}<select name="${field}"><option value="">Любая</option>${values.map(v=>`<option value="${v}">${fmt(v)}</option>`).join('')}</select></label>`;
}
function modelRow(row, i, disc) {
  const {model,tons,track,brake,specs} = row;
  const code = model.replace('*','');
  const uncertain = code !== model || Object.values(row.specs).includes(null) || !track || !tons;
  const product = 'Ось ' + code + (track ? ', колея ' + track + ' мм' : '') + (uncertain ? ' (нужна сверка с паспортом)' : '');
  const detail = Object.entries({'Колея, мм':track,'Тормоз, мм':brake,...specs}).map(([label,value]) =>
    `<div><dt>${label}</dt><dd>${fmt(value)}</dd></div>`).join('');
  return `<tr class="ax-line" data-tons="${tons||''}" data-track="${track||''}" data-code="${code}">
      <th scope="row">${model}</th><td>${disc ? specs['Тип оси'] : fmt(tons)}</td><td>${fmt(track)}</td>
      <td class="ax-wide">${brake}</td><td class="ax-wide">${specs['Подшипники'] || specs['Суппорт WABCO']}</td>
      <td><button type="button" aria-controls="spec-${i}" aria-expanded="true" aria-label="Характеристики ${code}">Открыть</button></td>
    </tr>
    <tr id="spec-${i}" class="ax-info"><td colspan="6">
      <dl>${detail}</dl>
      ${uncertain ? '<p>Перед заказом уточните маркировку и спорные параметры по паспорту производителя.</p>' : ''}
      <a class="ax-cta" href="/writing.html?product=${encodeURIComponent(product)}">Запросить цену на ${code} →</a>
    </td></tr>`;
}
function productPage(slug, html) {
  const [rows,title,intro,note] = catalog[slug];
  const base = slug.replace(/-2$/, '');
  const pair = catalog[base+'-2'];
  const disc = slug === 'os-diskovogo-tormoza';
  const german = base === 'nemetskiy-tip-osi';
  const src = html.match(/src="(\/img\/trailer-axle\/harakteristika-[^"]+)"/)[1];
  const alt = pair && (slug===base ? base+'-2' : base);
  const pictures = pair ? [thumb(base+'-2'),thumb(base)] : [thumb(slug)];
  const labels = german ? ['Фотография','Чертёж'] : ['Вид 1','Вид 2'];
  const table = rows.map((row,i)=>modelRow(row,i,disc)).join('\n    ');
  const flags = rows.some(r=>r.model.includes('*'));
  const sections = `<main class="ax-product">
      <section class="ax-intro">
        <div class="ax-photo">
          ${pictures.map((src,i)=>`<a href="${src}" target="_blank" rel="noopener"${i?' hidden':''}><img src="${src}" alt="${title} — ${labels[i]}" loading="${i?'lazy':'eager'}"></a>`).join('')}
          ${pair?`<div class="ax-tabs" hidden>${labels.map((l,i)=>`<button type="button" aria-pressed="${i===0}">${l}</button>`).join('')}</div>`:''}
        </div>
        <div class="ax-copy">
          <h2>${disc ? 'Дисковые тормоза' : 'Нагрузка ' + range(rows.map(r=>r.tons)) + ' т'}</h2>
          <p>${intro}</p>
          <p>Цена и срок поставки по России зависят от исполнения, количества и города доставки.</p>
          <a class="ax-cta" href="#models">Подобрать ось ↓</a>
        </div>
      </section>
      <section class="ax-panel" id="models">
        <div class="ax-head"><h2>Подбор по характеристикам</h2><a href="${src}" target="_blank" rel="noopener">Оригинал таблицы ↗</a></div>
        <div class="ax-filters" hidden>
          <label>Модель или деталь<input type="search" placeholder="${disc?'Модель или суппорт':'Модель или подшипник'}" autocomplete="off"></label>
          ${picker('Нагрузка, т','tons',rows)}
          ${picker('Колея, мм','track',rows)}
          <button type="button">Сбросить</button>
        </div>
        <div class="ax-head ax-notes"><span aria-live="polite" class="ax-count"></span>${flags?'<span>* Маркировку нужно сверить</span>':''}</div>
        <table aria-label="${title}">
          <thead><tr><th>Модель</th><th>${disc?'Тип':'Тонны'}</th><th>Колея, мм</th><th class="ax-wide">Тормоз, мм</th><th class="ax-wide">${disc?'Суппорт':'Подшипники'}</th><th>Детали</th></tr></thead>
          <tbody>
    ${table}
          </tbody>
        </table>
        <p class="ax-empty" hidden>Совпадений нет. Измените условия или сбросьте фильтры.</p>
        <details class="ax-source"><summary>Таблица производителя</summary><a href="${src}" target="_blank" rel="noopener"><img src="${src}" alt="Исходные характеристики серии" loading="lazy"></a></details>
      </section>
      <section class="ax-panel ax-guide">
        <h2>Что проверить при подборе</h2>
        <p>${note}</p>
        <p>Для расчёта выберите строку и нажмите «Запросить цену». В заявке укажите количество и город. Если маркировка неизвестна, приложите фото таблички к письму на <a href="mailto:lfobdm@163.com">lfobdm@163.com</a>.</p>
        <div class="ax-head"><a href="${target('bridge-trailer-page')}">← Все типы осей</a>${alt?`<a href="${target(alt)}">${catalog[alt][1]} →</a>`:'<a href="/vozdushnaya-podveska/vozdushnaya-podveska.html">Подвески →</a>'}</div>
      </section>
      `;
  return html.replace(/<main\b[^>]*>[\s\S]*?(?=<div class="page">)/,()=>sections.replace(/ +\n/g,'\n'))
    .replace(/<h1[^>]*>[\s\S]*?<\/h1>/,`<h1 id="proizv">${title}</h1>`)
    .replace(/<span class="navigat">[^<]*<\/span>/,`<span class="navigat">${title}</span>`)
    .replace('Сборка переднего и заднего моста прицепа','Оси и мосты')
    .replace(/<title>.*?<\/title>/,`<title>${title} — поставка из Китая</title>`)
    .replace(/<meta name="description" content="[^"]*"[^>]*>/,`<meta name="description" content="${title}. ${intro}" />`);
}

function listing() {
  const items = Object.entries(catalog).map(([slug,[rows,title]])=>{
    const track = range(rows.map(r=>r.track));
    const label = rows[0].tons ? range(rows.map(r=>r.tons))+' т' : 'Диски 375 / 430 мм';
    return `<section class="product">
        <div class="image"><a href="${target(slug)}"><img src="${thumb(slug)}" alt="${title}" loading="lazy"></a></div>
        <div class="prod" data-name="${title}"><a href="${target(slug)}">${title}</a></div>
        <div class="ax-meta">${label} · Колея ${track} мм</div>
      </section>`;
  });
  return `<main class="ax-catalog">
      <section class="ax-panel ax-guide">
        <h2>Подбор оси для полуприцепа</h2>
        <p>Для сравнения начните с типа оси и колеи. В карточках можно искать по маркировке, сверять размеры и запрашивать стоимость партии.</p>
        <div class="ax-head"><a href="${target('nemetskiy-tip-osi-2')}">Немецкие оси на 12 т →</a><a href="${target('amerikanskiy-tip-osi-2')}">Американские оси на 13 т с колеёй 1 968 мм →</a></div>
      </section>
      ${items.join('\n      ')}
    </main>`;
}

module.exports = function axlePage(file, html) {
  const slug = path.basename(file,'.html');
  if (path.basename(path.dirname(file)) !== 'trailer-axle') return html;
  if (!html.includes('/css/axles.css')) html = html.replace('</head>','  <link rel="stylesheet" href="/css/axles.css" />\n</head>');
  if (slug === 'bridge-trailer-page') return html.replace(/<main\b[\s\S]*?<\/main>/,listing)
    .replace(/<div class="company">[\s\S]*?<\/div>\s*/, '');
  if (!Object.hasOwn(catalog,slug)) return html;
  if (!html.includes('/js/axles.js')) html = html.replace('</body>','  <script src="/js/axles.js" defer></script>\n</body>');
  return productPage(slug,html)
    .replace(/(страница: )Немецкий тип оси №2/g, '$1Немецкие оси на 12 т')
    .replace(/(страница: )Американский тип оси №2/g, '$1Американские оси с колеёй 1 968 мм');
};
