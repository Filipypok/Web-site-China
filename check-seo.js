// Проверка статической версии без сетевых запросов и сторонних зависимостей.
const fs = require('node:fs');
const path = require('node:path');
const origin = 'https://lfobdm.ru';

module.exports = function checkSeo(output = new Map()) {
  const errors = [];
  const files = new Set();
  function visit(dir) {
    for (const entry of fs.readdirSync(path.join(__dirname, dir), { withFileTypes: true })) {
      if (entry.name.startsWith('.') || ['node_modules', 'partials'].includes(entry.name)) continue;
      const name = dir + '/' + entry.name;
      if (entry.isDirectory()) visit(name);
      else if (entry.isFile()) files.add(name);
    }
  }
  visit('');
  const read = name => {
    const file = path.join(__dirname, name);
    return output.get(file) ?? fs.readFileSync(file, 'utf8');
  };
  const pages = [...files].filter(f => f.endsWith('.html'));
  const listed = [...read('/sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
  const titles = new Map(), descriptions = new Map(), headings = new Map();
  const links = new Map();
  const check = (ok, msg) => { if (!ok) errors.push(msg); };
  check(read('/robots.txt').includes('Sitemap: ' + origin + '/sitemap.xml'), 'robots.txt: нет карты сайта');
  check(new Set(listed).size === listed.length, 'Повтор в sitemap.xml');
  for (const url of listed) check(url.startsWith(origin + '/') && files.has(url === origin + '/' ? '/index.html' : url.slice(origin.length)), url);
  for (const file of pages) {
    const html = read(file);
    const url = origin + (file === '/index.html' ? '/' : file);
    const head = html.split('</head>')[0];
    const valid = (ok, label) => check(ok, file + ' — ' + label);
    function one(source, regex, label, seen) {
      const results = [...source.matchAll(regex)];
      const value = (results[0]?.[1] || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      valid(results.length === 1 && value, label);
      if (seen) {
        valid(!seen.has(value), label + ' совпадает с ' + seen.get(value));
        seen.set(value, file);
      }
      return value;
    }
    const title = one(head, /<title>(.*?)<\/title>/gs, 'title', titles);
    const desc = one(head, /<meta name="description" content="([^"]*)"/g, 'description', descriptions);
    const name = one(html, /<h1\b[^>]*>(.*?)<\/h1>/gs, 'h1', headings);
    valid(one(head, /<link rel="canonical" href="([^"]*)"/g, 'canonical') === url, 'canonical URL');
    valid(!/<(?:div|img|iframe|body)\b/i.test(head), 'Недопустимый элемент в head');
    valid(head.includes('GTM-WN5W7DBW'), 'GTM');
    if (file === '/index.html') valid(head.includes('name="yandex-verification"'), 'Верификация Вебмастера');
    if (file !== '/404.html') {
      valid(head.includes('ym(103785029,'), 'Счётчик Метрики');
      valid((html.match(/mc\.yandex\.ru\/watch\/103785029/g) || []).length === 1, 'Пиксель Метрики');
    }
    const noindex = /<meta name="robots" content="[^"]*noindex/i.test(head);
    valid(noindex === ['/404.html', '/policy.html', '/consent.html'].includes(file), 'robots');
    valid(listed.includes(url) === !noindex, 'sitemap');
    for (const [k,v] of Object.entries({title, description:desc, url})) {
      valid(head.includes('property="og:' + k + '" content="' + v + '"'), 'og:' + k);
    }
    const image = one(head, /<meta property="og:image" content="([^"]*)"/g, 'og:image');
    valid(image.startsWith(origin + '/') && files.has(image.slice(origin.length)), 'Нет изображения ' + image);
    const schema = [...head.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(m => JSON.parse(m[1]));
    if (html.includes('<div class="page">')) {
      const products = schema.filter(obj => obj['@type'] === 'Product');
      const p = products[0];
      const series = html.match(/<p class="product-series" data-product-name="([^"]+)">([^<]+)<\/p>/);
      const fullName = series ? series[1] : name;
      if (series) {
        const models = series[2].replace(/^(Серия|Серии|Модель|Модели) /, '');
        valid(title.includes(fullName) && fullName.includes(models), 'Полное название и серия');
        valid(!name.includes(models) && html.includes('<span class="navigat">' + name + '</span>'), 'Короткое название в навигации');
      }
      valid(products.length === 1 && p.name === fullName && p.description === desc && p.url === url && files.has(p.image?.slice(origin.length)), 'Product');
    }
    if (!noindex && file !== '/index.html') {
      const trail = schema.filter(obj => obj['@type'] === 'BreadcrumbList');
      const end = trail[0]?.itemListElement.at(-1);
      valid(trail.length === 1 && end?.item === url && end.name === name, 'BreadcrumbList');
    }
    const targets = new Set();
    links.set(url, targets);
    for (const m of html.matchAll(/<(a|img|script|link)\b[^>]*?\s(?:href|src)=["']([^"']+)["']/gi)) {
      const target = new URL(m[2], url);
      if (target.origin !== origin) continue;
      const pathname = decodeURIComponent(target.pathname);
      valid(pathname === '/' || files.has(pathname), 'Нет файла ' + pathname);
      if (m[1] === 'a') targets.add(origin + pathname);
    }
  }
  const reachable = new Set([origin + '/']);
  for (const page of reachable) for (const link of links.get(page) || []) reachable.add(link);
  for (const url of listed) check(reachable.has(url), 'Нет перехода с главной: ' + url);
  const legacy = [...read('/404.html').matchAll(/"(\/[^"]+\.html)": "(\/[^"]+\.html)"/g)];
  check(legacy.length > 0, 'Нет карты старых адресов');
  for (const [, old, dest] of legacy) check(!files.has(old) && files.has(dest) && listed.includes(origin + dest), old + ' → ' + dest);
  if (errors.length) throw new Error(errors.join('\n'));
  console.log('SEO: проверено страниц ' + pages.length + ', старых адресов ' + legacy.length);
};
