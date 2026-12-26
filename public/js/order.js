/* صفحة تأكيد الأوردر */
(async function () {
  const number = new URLSearchParams(location.search).get('n');
  const numberEl = document.getElementById('orderNumber');
  const details = document.getElementById('orderDetails');

  if (number) numberEl.textContent = `#${number}`;

  try {
    await loadStore();
    wireWhatsapp(`أهلاً، عايز أتابع أوردر رقم #${number}`);
  } catch (err) {
    /* الشعار والواتساب مش أساسيين هنا */
  }

  if (!number) return;

  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(number)}`);
    if (!res.ok) throw new Error('not found');
    const data = await res.json();
    const order = data.order;
    numberEl.textContent = `#${order.number}`;

    details.innerHTML = `
      <div class="summary" style="text-align:start">
        <div class="summary-row"><span>الاسم</span><b>${escapeHtml(order.customer.name)}</b></div>
        <div class="summary-row"><span>المحافظة</span><b>${escapeHtml(order.customer.governorate)}</b></div>
        ${order.items
          .map(
            (i) => `<div class="summary-row"><span>${escapeHtml(i.name)} — مقاس ${escapeHtml(i.size)}${i.color ? ` · ${escapeHtml(i.color)}` : ''} · عدد ${i.qty}</span><b>${money(i.lineTotal)}</b></div>`
          )
          .join('')}
        <div class="summary-row"><span>الشحن</span><b>${order.shipping === 0 ? 'مجاني' : money(order.shipping)}</b></div>
        <div class="summary-row total"><span>الإجمالي (الدفع عند الاستلام)</span><b>${money(order.total)}</b></div>
      </div>`;
  } catch (err) {
    details.innerHTML = `<div class="summary-note">هنكلمك لتأكيد تفاصيل الأوردر.</div>`;
  }
})();
