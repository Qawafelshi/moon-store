/* الصفحة الرئيسية */
(async function () {
  const grid = document.getElementById('productGrid');
  try {
    await loadStore();
    wireWhatsapp();

    const count = document.getElementById('productCount');
    if (count) count.textContent = `${store.products.length} منتجات`;

    grid.innerHTML = store.products
      .map((p) => {
        const offer = (p.offers || []).find((o) => o.qty === 2);
        const perPiece = offer ? Math.round(offer.total / offer.qty) : null;
        return `
        <a class="card" href="/product.html?p=${encodeURIComponent(p.slug)}">
          <div class="card-img">
            <img src="${p.images[0]}" alt="${escapeHtml(p.name)}" loading="lazy" />
            ${p.badge ? `<span class="card-badge">${escapeHtml(p.badge)}</span>` : ''}
          </div>
          <div class="card-body">
            <div class="card-name">${escapeHtml(p.shortName || p.name)}</div>
            <div class="card-price">${money(p.price)} ${p.compareAt ? `<small><s>${money(p.compareAt)}</s></small>` : ''}</div>
            ${perPiece ? `<span class="card-offer">2 قطع = ${money(offer.total)} · ${perPiece} للقطعة</span>` : ''}
          </div>
        </a>`;
      })
      .join('');
  } catch (err) {
    grid.innerHTML = `<div class="empty" style="grid-column:1/-1"><p>تعذّر تحميل المنتجات. جرّب تحديث الصفحة.</p></div>`;
  }
})();
