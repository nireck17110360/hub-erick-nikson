'use strict';

function commercialUrl(value) {
  if (typeof value !== 'string' || !/^(?:\/(?!\/)|https:\/\/)/i.test(value)) return null;
  try {
    const url = new URL(value, location.origin);
    if (url.username || url.password) return null;
    if (url.protocol === 'https:' || (url.protocol === 'http:' && url.origin === location.origin)) return url;
  } catch {
    return null;
  }
  return null;
}

function approvedClaimsUrl(config) {
  const url = config.complaints.enabled === true ? commercialUrl(config.complaints.url) : null;
  return url?.hostname === 'tally.so' && /^\/r\/[a-z0-9]+\/?$/i.test(url.pathname) ? url : null;
}

function initLegal(config) {
  const claims = approvedClaimsUrl(config);
  for (const item of document.querySelectorAll('[data-claims]')) {
    const link = item.querySelector('a');
    const pending = item.querySelector('[data-claims-pending]');
    if (!claims) continue;
    link.href = claims.href;
    link.hidden = false;
    pending.hidden = true;
  }

  if (config.legal.approved !== true) return;
  for (const item of document.querySelectorAll('[data-legal]')) {
    const url = commercialUrl(config.legal[item.dataset.legal]);
    if (!url) continue;
    const link = document.createElement('a');
    link.href = url.href;
    link.textContent = item.textContent;
    item.replaceChildren(link);
  }
  const status = document.querySelector('#estado-legal');
  if (status) {
    status.textContent = config.legal.sellerName ? `Proveedor: ${config.legal.sellerName}` : '';
    status.hidden = !status.textContent;
  }
}

initLegal(cfpConfig);
