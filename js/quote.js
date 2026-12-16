(() => {
  const preview = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  function bind(form) {
    const { phone, email, comment, quantity, city } = form.elements;
    function contacts() {
      const digits = phone.value.replace(/\D/g, '').length;
      const invalid = phone.value.trim() && (digits < 7 || digits > 15);
      phone.setCustomValidity(invalid ? 'Проверьте номер телефона.' :
        !digits && !email.value.trim() ? 'Укажите телефон или электронную почту.' : '');
    }
    for (const field of [phone, email]) field.addEventListener('input', contacts);
    form.addEventListener('input', () => { form.querySelector('.rfq-notice').hidden = true; });
    for (const field of [comment, quantity, city]) {
      field.addEventListener('input', () => field.setCustomValidity(''));
    }
    form.addEventListener('submit', event => {
      contacts();
      for (const field of [comment, quantity, city]) {
        field.setCustomValidity(field.value.trim() ? '' : 'Заполните поле.');
      }
      if (!/[1-9]/.test(quantity.value)) quantity.setCustomValidity('Укажите объём партии числом, например 20 шт.');
      if (!form.reportValidity() || preview) {
        event.preventDefault();
        if (preview && form.checkValidity()) {
          const notice = form.querySelector('.rfq-notice');
          notice.hidden = false;
          notice.textContent = 'Предпросмотр на вашем компьютере. Поля заполнены, запрос не отправлен.';
          notice.scrollIntoView({block: 'nearest'});
        }
      }
    });
    if (preview) form.querySelector('button[type=submit]').textContent = 'Проверить заявку без отправки';
  }

  const pageForm = document.querySelector('form.rfq');
  if (pageForm) {
    const params = new URLSearchParams(location.search);
    for (const [field, key] of [['comment','product'], ['city','city'], ['quantity','quantity']]) {
      if (params.get(key)) pageForm.elements[field].value = params.get(key);
    }
    bind(pageForm);
    return;
  }

  const gallery = document.querySelector('.catalog-photos');
  if (gallery) {
    const tabs = gallery.querySelector('.media-switch');
    const pictures = [...gallery.querySelectorAll('a')];
    if (tabs) {
      const buttons = [...tabs.children];
      const select = i => pictures.forEach((pic, j) => {
        pic.hidden = j !== i;
        buttons[j].setAttribute('aria-pressed', String(i === j));
      });
      buttons.forEach((button, i) => button.onclick = () => select(i));
      select(0);
      tabs.hidden = false;
    }
  }

  // Load only the form markup. The standalone page remains the fallback.
  if (!window.HTMLDialogElement || !document.querySelector('.catalog-main')) return;
  let dialog, loading;
  async function createDialog() {
    const response = await fetch('/writing.html', {signal: AbortSignal.timeout(6000)});
    if (!response.ok) throw new Error('Form unavailable');
    const markup = (await response.text()).match(/<form class="rfq"[\s\S]*?<\/form>/)?.[0];
    if (!markup) throw new Error('No form');
    const box = document.createElement('dialog');
    box.className = 'rfq-dialog';
    box.setAttribute('aria-labelledby', 'rfq-title');
    box.innerHTML = '<header><h2 id="rfq-title">Запрос стоимости</h2><button type="button" aria-label="Закрыть">×</button></header>' + markup;
    box.querySelector('button').onclick = () => box.close();
    box.addEventListener('click', e => {
      if (e.target === box && (e.clientX < box.getBoundingClientRect().left ||
          e.clientX > box.getBoundingClientRect().right || e.clientY < box.getBoundingClientRect().top ||
          e.clientY > box.getBoundingClientRect().bottom)) box.close();
    });
    document.body.append(box);
    bind(box.querySelector('form'));
    return box;
  }
  document.addEventListener('click', async event => {
    const link = event.target.closest('a.catalog-request, a.order-btn-accent[href*="writing.html"]');
    if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
    const url = new URL(link.href);
    if (url.pathname !== '/writing.html') return;
    event.preventDefault();
    try {
      loading ||= createDialog();
      dialog = await loading;
      const form = dialog.querySelector('form');
      if (dialog.dataset.last !== link.href) {
        form.elements.comment.value = url.searchParams.get('product') || document.querySelector('h1').textContent.trim();
        form.elements.quantity.value = '';
        form.elements.details.value = '';
        form.elements.consent.checked = false;
        dialog.dataset.last = link.href;
      }
      form.querySelector('.rfq-notice').hidden = true;
      dialog.showModal();
      dialog.scrollTop = 0;
      if (matchMedia('(pointer: fine)').matches) form.elements.quantity.focus({preventScroll:true});
    } catch {
      location.assign(link.href);
    }
  });
})();
