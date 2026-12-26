/* أدوات مشتركة لكل صفحات المتجر */
const CART_KEY = 'dibo_cart_v1';
const store = { products: null, settings: null, brand: null };

const money = (n) => `${Number(n || 0).toLocaleString('en-US')}\u00A0ج.م`;

async function loadStore() {
  if (store.products) return store;
  const res = await fetch('/api/products');
  if (!res.ok) throw new Error('تعذّر تحميل المنتجات');
  const data = await res.json();
  store.brand = data.brand;
  store.products = data.products;
  store.settings = data.settings;
  return store;
}

function getCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY)) || [];
  } catch (err) {
    return [];
  }
}

function setCart(items) {
  localStorage.setItem(CART_KEY, JSON.stringify(items));
  updateCartBadge();
}

function addToCart(line) {
  const cart = getCart();
  const found = cart.find((l) => l.slug === line.slug && l.size === line.size && l.color === line.color);
  if (found) found.qty = Math.min(20, found.qty + line.qty);
  else cart.push(line);
  setCart(cart);
}

function cartCount() {
  return getCart().reduce((sum, l) => sum + l.qty, 0);
}

function updateCartBadge() {
  const badge = document.getElementById('cartBadge');
  if (!badge) return;
  const count = cartCount();
  badge.textContent = count;
  badge.classList.toggle('show', count > 0);
}

function priceForQty(product, qty) {
  const offers = product.offers || [];
  const exact = offers.find((o) => o.qty === qty);
  if (exact) return exact.total;
  if (!offers.length) return product.price * qty;
  const best = offers.slice().sort((a, b) => b.qty - a.qty)[0];
  return Math.round((best.total / best.qty) * qty);
}

function unitPrice(product, qty) {
  return Math.round(priceForQty(product, qty) / qty);
}

function whatsappLink(message) {
  const number = (store.settings && store.settings.whatsapp) || '';
  const brand = (store.brand && store.brand.name) || '';
  return `https://wa.me/${number}?text=${encodeURIComponent(message || `أهلاً، عايز أستفسر عن منتجات ${brand}`)}`;
}

function wireWhatsapp(message) {
  const links = document.querySelectorAll('[data-wa]');
  links.forEach((a) => {
    a.href = whatsappLink(a.dataset.wa || message);
    a.target = '_blank';
    a.rel = 'noopener';
  });
}

function toast(text) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = text;
  requestAnimationFrame(() => el.classList.add('show'));
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 2400);
}

function productBySlug(slug) {
  return (store.products || []).find((p) => p.slug === slug);
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function applyBrand() {
  const brand = store.brand || {};
  document.querySelectorAll('[data-brand-name]').forEach((el) => (el.textContent = brand.name || ''));
}

document.addEventListener('DOMContentLoaded', () => {
  updateCartBadge();
  applyBrand();
});
