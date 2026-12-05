'use strict';

const dayInMilliseconds = 86_400_000;

function promotionWindow(promotion) {
  const limaTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?-05:00$/;
  if (promotion.enabled !== true || !limaTime.test(promotion.startsAt) || !limaTime.test(promotion.endsAt)) return null;
  const start = Date.parse(promotion.startsAt);
  const end = Date.parse(promotion.endsAt);
  return end === start + promotion.durationDays * dayInMilliseconds ? { start, end } : null;
}

function priceFor(sku, config, now = Date.now()) {
  const plan = config.products[sku];
  const period = promotionWindow(config.promotion);
  return period && now >= period.start && now < period.end ? plan.launch : plan.regular;
}

function soles(cents) {
  return `S/ ${(cents / 100).toFixed(2)}`;
}

function whatsappMessage(sku, method, config, now = Date.now()) {
  return [
    '¡Hola, Erick Nikson!',
    '',
    'He realizado el pago de Control Financiero Personal 2027.',
    '',
    `Producto: ${config.products[sku].name}`,
    `Código: ${sku}`,
    `Importe: ${soles(priceFor(sku, config, now))}`,
    `Medio de pago: ${config.purchase.methods[method].label}`,
    'Correo de entrega: [Completar]',
    '',
    'Adjunto mi comprobante de pago.',
    '',
    'Gracias.',
  ].join('\n');
}

function whatsappUrl(sku, method, config, now = Date.now()) {
  const number = config.purchase.whatsapp;
  if (typeof number !== 'string' || !/^[1-9]\d{7,14}$/.test(number)) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(whatsappMessage(sku, method, config, now))}`;
}

function checkoutReady(config) {
  const { purchase, legal } = config;
  const { yape, transferencia: bcp } = purchase.methods;
  const qr = commercialUrl(yape.qr);
  const named = value => typeof value === 'string' && value.trim().length > 0;
  const documents = ['terminos', 'privacidad', 'reembolsos', 'soporte', 'vendedor'];
  return purchase.enabled === true && legal.approved === true && named(legal.sellerName) &&
    typeof purchase.whatsapp === 'string' && /^[1-9]\d{7,14}$/.test(purchase.whatsapp) &&
    named(yape.holder) && qr?.origin === location.origin && named(bcp.holder) &&
    typeof bcp.account === 'string' && /^\d+$/.test(bcp.account) &&
    typeof bcp.cci === 'string' && /^\d{20}$/.test(bcp.cci) &&
    documents.every(key => commercialUrl(legal[key])) && Boolean(approvedClaimsUrl(config));
}

function initPurchase(config) {
  const form = document.querySelector('#solicitud-form');
  const sku = form.elements.modalidad;
  const method = form.elements.medio;
  const amount = form.querySelector('#importe');
  const send = form.querySelector('#enviar');
  const manual = form.querySelector('#copia-manual');
  const copyStatus = form.querySelector('#resultado-copia');
  const priceStatus = form.querySelector('#aviso-precio');
  const panels = [...form.querySelectorAll('[data-method]')];
  const promotionNote = document.querySelector('#promocion');
  const startingPrice = document.querySelector('[data-starting-price]');
  const packLabel = document.querySelector('[data-pack-label]');
  const packRegular = document.querySelector('[data-pack-regular]');
  const packSaving = document.querySelector('[data-pack-saving]');
  const ready = checkoutReady(config);
  const copyButtons = form.querySelectorAll('[data-copy]');
  const dateFormat = new Intl.DateTimeFormat('es-PE', {
    timeZone: config.promotion.timeZone, dateStyle: 'medium', timeStyle: 'short',
  });
  let lastSku;
  let lastPrice;
  let timer;

  document.querySelector('[data-email]').textContent = config.purchase.email;
  send.disabled = !ready;
  if (ready) {
    document.querySelector('#estado-ventas').textContent = 'Elige tu modalidad y revisa las condiciones antes de pagar.';
    form.querySelector('#ayuda-compra').textContent = 'WhatsApp abrirá un borrador. Completa tu correo y adjunta la captura antes de enviarlo.';
    const { yape, transferencia: bcp } = config.purchase.methods;
    form.querySelector('[data-qr-image]').src = yape.qr;
    for (const link of form.querySelectorAll('[data-qr-open], [data-qr-download]')) link.href = yape.qr;
    form.querySelector('[data-account]').textContent = bcp.account;
    form.querySelector('[data-cci]').textContent = bcp.cci;
    for (const panel of panels) {
      panel.querySelector('[data-holder]').textContent = config.purchase.methods[panel.dataset.method].holder;
      panel.querySelector('[data-payment-preview]').hidden = true;
      panel.querySelector('[data-payment-details]').hidden = false;
    }
  }

  function refreshPrices(now = Date.now()) {
    const prices = Object.fromEntries(Object.keys(config.products).map(key => [key, priceFor(key, config, now)]));
    for (const card of document.querySelectorAll('[data-plan]')) {
      card.querySelector('[data-price]').textContent = soles(prices[card.dataset.plan]);
    }
    startingPrice.textContent = `Desde ${soles(Math.min(...Object.values(prices)))}`;
    const regular = config.products['CFP-PACK'].regular;
    const saving = prices['CFP-EXCEL'] + prices['CFP-SHEETS'] - prices['CFP-PACK'];
    const isLaunch = prices['CFP-PACK'] < regular;
    packLabel.textContent = isLaunch ? 'PRECIO DE LANZAMIENTO' : 'MEJOR VALOR';
    packRegular.textContent = soles(regular);
    packRegular.hidden = !isLaunch;
    packSaving.textContent = `Ahorra ${soles(saving)} frente a comprar ambas versiones por separado.`;
    promotionNote.hidden = !isLaunch;
    const period = promotionWindow(config.promotion);
    if (isLaunch) {
      promotionNote.textContent = `Precio de lanzamiento del Pack del ${dateFormat.format(period.start)} hasta el ${dateFormat.format(period.end)} (hora de Lima).`;
    }
    const price = prices[sku.value];
    const changed = lastSku === sku.value && lastPrice !== price;
    if (changed) {
      priceStatus.textContent = `El precio cambió de ${soles(lastPrice)} a ${soles(price)}. Si ya pagaste otro importe, indícalo al adjuntar el comprobante y evita un segundo pago.`;
      priceStatus.hidden = false;
    }
    amount.value = soles(price);
    lastPrice = price;
    lastSku = sku.value;
    clearTimeout(timer);
    const boundary = period && [period.start, period.end].find(time => time > now);
    if (boundary) timer = setTimeout(refreshPrices, Math.min(boundary - now, 2_147_000_000));
    return changed;
  }

  function refreshSelection() {
    for (const panel of panels) panel.hidden = panel.dataset.method !== method.value;
    form.querySelector('[data-compatibility]').textContent = config.products[sku.value].compatibility;
    if (lastSku !== sku.value) priceStatus.hidden = true;
    copyStatus.textContent = '';
    manual.hidden = true;
    refreshPrices();
  }

  for (const link of document.querySelectorAll('[data-select]')) {
    link.addEventListener('click', () => {
      sku.value = link.dataset.select;
      refreshSelection();
      window.requestAnimationFrame(() => sku.focus({ preventScroll: true }));
    });
  }
  form.addEventListener('change', refreshSelection);
  window.addEventListener('focus', () => refreshPrices());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshPrices(); });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!ready) return;
    const now = Date.now();
    if (refreshPrices(now)) return;
    const url = whatsappUrl(sku.value, method.value, config, now);
    if (url) window.location.assign(url);
  });

  for (const button of copyButtons) {
    const field = button.dataset.copy;
    if (field === 'amount') button.disabled = false;
    button.addEventListener('click', async () => {
      refreshPrices();
      if (field !== 'amount' && (!ready || method.value !== 'transferencia')) return;
      const value = field === 'amount' ? (lastPrice / 100).toFixed(2) : config.purchase.methods.transferencia[field];
      try {
        await navigator.clipboard.writeText(value);
        copyStatus.textContent = `${field === 'account' ? 'Cuenta copiada' : field === 'cci' ? 'CCI copiado' : 'Importe copiado'}.`;
      } catch {
        manual.value = value;
        manual.hidden = false;
        manual.focus();
        manual.select();
        copyStatus.textContent = 'El dato está seleccionado. Cópialo manualmente.';
      }
    });
  }
  refreshSelection();
}


function initGallery() {
  const dialog = document.querySelector('.cfp-lightbox');
  if (typeof dialog.showModal !== 'function') return;
  const shots = Array.from(document.querySelectorAll('.cfp-shot'));
  const image = dialog.querySelector('img');
  const imageViewport = dialog.querySelector('.cfp-lightbox__image');
  const zoom = dialog.querySelector('[data-zoom]');
  const zoomHelp = dialog.querySelector('#captura-ayuda');
  const heading = dialog.querySelector('h3');
  const count = dialog.querySelector('[data-counter]');
  let index = 0;
  let trigger = null;

  function setZoom(expanded) {
    imageViewport.toggleAttribute('data-zoomed', expanded);
    imageViewport.tabIndex = expanded ? 0 : -1;
    zoom.setAttribute('aria-pressed', String(expanded));
    zoomHelp.hidden = !expanded;
    imageViewport.scrollTo(0, 0);
  }

  function show(position) {
    setZoom(false);
    index = (position + shots.length) % shots.length;
    const shot = shots[index];
    image.src = shot.href;
    image.alt = shot.querySelector('img').alt;
    const [title, platform] = shot.querySelector('.cfp-shot__label').children;
    heading.textContent = `${title.textContent} · ${platform.textContent}`;
    count.textContent = `${index + 1} de ${shots.length}`;
  }

  shots.forEach((shot, position) => {
    shot.setAttribute('aria-haspopup', 'dialog');
    shot.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      trigger = shot;
      show(position);
      dialog.showModal();
    });
  });
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  zoom.addEventListener('click', () => {
    const expanded = !imageViewport.hasAttribute('data-zoomed');
    setZoom(expanded);
    if (expanded) imageViewport.focus({ preventScroll: true });
  });
  for (const button of dialog.querySelectorAll('[data-step]')) {
    button.addEventListener('click', () => show(index + Number(button.dataset.step)));
  }
  dialog.addEventListener('keydown', (event) => {
    if (event.target === imageViewport && imageViewport.hasAttribute('data-zoomed')) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    show(index + (event.key === 'ArrowRight' ? 1 : -1));
  });
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => trigger?.focus({ preventScroll: true }));
}

initPurchase(cfpConfig);
initGallery();
