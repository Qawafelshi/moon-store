/* صفحة السلة */
(async function () {
  const list = document.getElementById('cartList');
  const summary = document.getElementById('cartSummary');
  const empty = document.getElementById('emptyCart');
  const content = document.getElementById('cartContent');

  try {
    await loadStore();
  } catch (err) {
    list.innerHTML = '<div class="empty"><p>تعذّر تحميل البيانات. جرّب تحديث الصفحة.</p></div>';
    return;
  }
  wireWhatsapp();

  function render() {
    const cart = getCart().filter((l) => productBySlug(l.slug));
    if (!cart.length) {
      content.style.display = 'none';
      empty.style.display = 'block';
      return;
    }
    content.style.display = 'block';
    empty.style.display = 'none';

    list.innerHTML = cart
      .map((line, idx) => {
        const p = productBySlug(line.slug);
        const total = priceForQty(p, line.qty);
        return `<div class="cart-item">
          <div class="cart-item-img"><img src="${p.images[0]}" alt="${escapeHtml(p.name)}" /></div>
          <div class="cart-item-body">
            <div class="cart-item-name">${escapeHtml(p.name)}</div>
            <div class="cart-item-meta">مقاس ${escapeHtml(line.size)}${line.color ? ` · ${escapeHtml(line.color)}` : ''}</div>
            <div class="cart-item-foot">
              <div class="qty">
                <button type="button" data-act="dec" data-i="${idx}" aria-label="تقليل">−</button>
                <span>${line.qty}</span>
                <button type="button" data-act="inc" data-i="${idx}" aria-label="زيادة">+</button>
              </div>
              <div class="cart-item-price">${money(total)}</div>
            </div>
            <button class="remove-btn" type="button" data-act="del" data-i="${idx}">امسح من السلة</button>
          </div>
        </div>`;
      })
      .join('');

    const subtotal = cart.reduce((sum, l) => sum + priceForQty(productBySlug(l.slug), l.qty), 0);
    const freeOver = store.settings.freeShippingOver;
    const remaining = freeOver ? freeOver - subtotal : 0;

    summary.innerHTML = `
      <div class="summary">
        <div class="summary-row"><span>إجمالي المنتجات</span><b>${money(subtotal)}</b></div>
        <div class="summary-row"><span>الشحن</span><span>بيتحسب حسب المحافظة</span></div>
        <div class="summary-row total"><span>الإجمالي قبل الشحن</span><b>${money(subtotal)}</b></div>
        ${remaining > 0 ? `<div class="free-hint">لو إجمالي الأوردر وصل ${money(freeOver)}، الشحن يبقى مجاني — فاضل ${money(remaining)}</div>` : `<div class="free-hint">مبروك، الشحن عليك مجاني 🎉</div>`}
        <a class="btn btn-primary btn-block" href="/checkout.html" style="margin-top:14px">إتمام الطلب</a>
        <div class="summary-note">الدفع عند الاستلام · هنكلمك لتأكيد الأوردر</div>
      </div>`;
  }

  list.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const cart = getCart();
    const i = Number(btn.dataset.i);
    const act = btn.dataset.act;
    if (act === 'del') cart.splice(i, 1);
    if (act === 'inc') cart[i].qty = Math.min(20, cart[i].qty + 1);
    if (act === 'dec') cart[i].qty = Math.max(1, cart[i].qty - 1);
    setCart(cart);
    render();
  });

  render();
})();
