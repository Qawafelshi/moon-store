/* صفحة المنتج */
(async function () {
  const params = new URLSearchParams(location.search);
  const slug = params.get('p');
  const el = (id) => document.getElementById(id);

  let product = null;
  let selectedOffer = 1;
  let selectedSize = '';
  let selectedColor = '';
  let activeImage = 0;

  try {
    await loadStore();
  } catch (err) {
    el('pTitle').textContent = 'تعذّر تحميل المنتج';
    return;
  }

  product = productBySlug(slug) || store.products[0];
  if (!product) return;

  document.title = `${product.name} | ${(store.brand && store.brand.name) || ''}`;
  wireWhatsapp(`أهلاً، عايز أستفسر عن ${product.name}`);

  // ----- الصور
  const mainImg = el('mainImg');
  mainImg.src = product.images[0];
  mainImg.alt = product.name;
  el('dots').innerHTML = product.images
    .map((_, i) => `<button class="dot ${i === 0 ? 'active' : ''}" data-i="${i}" aria-label="صورة ${i + 1}" style="border:0;padding:0"></button>`)
    .join('');
  el('dots').addEventListener('click', (e) => {
    const btn = e.target.closest('.dot');
    if (!btn) return;
    activeImage = Number(btn.dataset.i);
    mainImg.src = product.images[activeImage];
    document.querySelectorAll('.dot').forEach((d, i) => d.classList.toggle('active', i === activeImage));
  });

  // ----- العنوان والسعر
  el('pTitle').textContent = product.name;
  el('pCompare').innerHTML = product.compareAt ? `<s>${money(product.compareAt)}</s>` : '';
  const noteEl = document.querySelector('.p-note');
  if (noteEl && product.compareAt) {
    noteEl.textContent = `الدفع عند الاستلام · توصيل من 1 لـ 3 أيام عمل · وفّر ${money(product.compareAt - product.price)}`;
  }

  // ----- العروض
  el('offers').innerHTML = (product.offers || [])
    .map((o) => {
      const per = Math.round(o.total / o.qty);
      const free = store.settings.freeShippingOver && o.total >= store.settings.freeShippingOver;
      return `<button class="offer ${o.qty === 1 ? 'selected' : ''}" data-qty="${o.qty}" type="button">
        <span class="offer-radio"></span>
        <span class="offer-main">
          <span class="offer-title">${o.qty === 1 ? 'قطعة واحدة' : o.qty === 2 ? 'قطعتين' : `${o.qty} قطع`}${free ? '<span class="offer-free">شحن مجاني</span>' : ''}</span>
          <span class="offer-meta">${per} ج.م للقطعة${o.qty > 1 ? ` · بدل ${money(product.price)}` : ''}</span>
        </span>
        <span class="offer-total">${money(o.total)}</span>
      </button>`;
    })
    .join('');

  el('offers').addEventListener('click', (e) => {
    const btn = e.target.closest('.offer');
    if (!btn) return;
    selectedOffer = Number(btn.dataset.qty);
    document.querySelectorAll('.offer').forEach((b) => b.classList.toggle('selected', b === btn));
    updatePrice();
  });

  // ----- المقاسات
  const sizes = product.sizes || [];
  el('sizes').innerHTML = sizes
    .map((s) => `<button class="chip" data-size="${escapeHtml(s.value)}" type="button">${escapeHtml(s.value)}${s.hint ? `<small>${escapeHtml(s.hint)}</small>` : ''}</button>`)
    .join('');
  if (sizes.length === 1) {
    selectedSize = sizes[0].value;
    el('sizes').querySelector('.chip').classList.add('selected');
  }
  el('sizeHint').textContent = sizes.length > 1 ? 'اختار مقاسك' : '';
  el('sizes').addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    selectedSize = btn.dataset.size;
    document.querySelectorAll('#sizes .chip').forEach((b) => b.classList.toggle('selected', b === btn));
  });

  // ----- الألوان
  el('colors').innerHTML = (product.colors || [])
    .map((c, i) => `<button class="chip color-chip ${i === 0 ? 'selected' : ''}" data-color="${escapeHtml(c.name)}" type="button"><span class="swatch" style="background:${c.hex}"></span>${escapeHtml(c.name)}</button>`)
    .join('');
  selectedColor = (product.colors && product.colors[0] && product.colors[0].name) || '';
  el('colors').addEventListener('click', (e) => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    selectedColor = btn.dataset.color;
    document.querySelectorAll('#colors .chip').forEach((b) => b.classList.toggle('selected', b === btn));
  });

  // ----- الوصف
  el('desc').innerHTML = (product.description || []).map((p) => `<p>${escapeHtml(p)}</p>`).join('');

  function updatePrice() {
    const total = priceForQty(product, selectedOffer);
    el('pPrice').textContent = money(total);
    el('barPrice').textContent = money(total);
  }
  updatePrice();

  // ----- الشراء
  el('buyBtn').addEventListener('click', () => {
    if (!selectedSize) {
      toast('اختار المقاس الأول');
      document.getElementById('sizes').scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    addToCart({ slug: product.slug, size: selectedSize, color: selectedColor, qty: selectedOffer });
    location.href = '/cart.html';
  });
})();
