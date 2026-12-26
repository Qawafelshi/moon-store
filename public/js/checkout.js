/* صفحة إتمام الطلب */
(async function () {
  const form = document.getElementById('checkoutForm');
  const govSelect = document.getElementById('governorate');
  const summaryBox = document.getElementById('checkoutSummary');
  const submitBtn = document.getElementById('submitBtn');

  try {
    await loadStore();
  } catch (err) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'تعذّر تحميل البيانات';
    return;
  }

  const cart = getCart().filter((l) => productBySlug(l.slug));
  if (!cart.length) {
    location.replace('/cart.html');
    return;
  }

  // المحافظات
  govSelect.innerHTML =
    '<option value="">اختار المحافظة</option>' +
    store.settings.governorates.map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join('');

  const subtotal = cart.reduce((sum, l) => sum + priceForQty(productBySlug(l.slug), l.qty), 0);

  function shippingFor(gov) {
    if (!gov) return null;
    if (store.settings.freeShippingOver && subtotal >= store.settings.freeShippingOver) return 0;
    const table = store.settings.shipping || {};
    return typeof table[gov] === 'number' ? table[gov] : store.settings.shippingDefault;
  }

  function renderSummary() {
    const gov = govSelect.value;
    const shipping = shippingFor(gov);
    const total = subtotal + (shipping || 0);
    summaryBox.innerHTML = `
      <div class="summary">
        <div class="summary-row"><span>المنتجات (${cart.reduce((s, l) => s + l.qty, 0)} قطع)</span><b>${money(subtotal)}</b></div>
        <div class="summary-row"><span>الشحن${gov ? ` — ${escapeHtml(gov)}` : ''}</span><b>${shipping === null ? 'بيتحسب بعد المحافظة' : money(shipping)}</b></div>
        <div class="summary-row total"><span>الإجمالي</span><b>${shipping === null ? money(subtotal) : money(total)}</b></div>
        <div class="summary-note">الدفع عند الاستلام · توصيل من 1 لـ 3 أيام عمل</div>
      </div>`;
  }
  renderSummary();
  govSelect.addEventListener('change', () => {
    govSelect.classList.remove('invalid');
    document.getElementById('err-governorate').classList.remove('show');
    renderSummary();
  });

  function setError(field, message) {
    const input = document.getElementById(field);
    const err = document.getElementById('err-' + field);
    if (message) {
      input.classList.add('invalid');
      err.textContent = message;
      err.classList.add('show');
    } else {
      input.classList.remove('invalid');
      err.classList.remove('show');
    }
  }

  ['name', 'phone', 'address'].forEach((f) => {
    document.getElementById(f).addEventListener('input', () => setError(f, ''));
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = document.getElementById('name').value.trim();
    const phone = document.getElementById('phone').value.replace(/[\s-]/g, '');
    const governorate = govSelect.value;
    const address = document.getElementById('address').value.trim();
    const notes = document.getElementById('notes').value.trim();

    let ok = true;
    if (name.length < 2) { setError('name', 'اكتب الاسم بالكامل'); ok = false; }
    if (!/^01[0125][0-9]{8}$/.test(phone)) { setError('phone', 'اكتب رقم موبايل مصري صحيح (مثال: 01012345678)'); ok = false; }
    if (!governorate) { setError('governorate', 'اختار المحافظة'); ok = false; }
    if (address.length < 10) { setError('address', 'اكتب العنوان بالتفصيل (الشارع ورقم العمارة)'); ok = false; }
    if (!ok) {
      const firstInvalid = form.querySelector('.invalid');
      if (firstInvalid) firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'بنأكد الأوردر…';

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: { name, phone, governorate, address, notes },
          items: cart.map((l) => ({ slug: l.slug, size: l.size, color: l.color, qty: l.qty }))
        })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error((data && data.error) || 'فشل إنشاء الأوردر');
      localStorage.removeItem('moon_cart_v1');
      location.href = `/order.html?ref=${encodeURIComponent(data.ref)}`;
    } catch (err) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'تأكيد الطلب';
      toast('حصلت مشكلة في تأكيد الأوردر. جرّب تاني أو كلمنا واتساب.');
    }
  });
})();
