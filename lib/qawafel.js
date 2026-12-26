/**
 * تصدير الأوردر لقوافل — المرحلة الثانية (جاهز، بس مقفول).
 *
 * عشان تشغّله: في data/settings.json خلّي qawafel.enabled = true وحط apiUrl،
 * أو حط متغيرات البيئة على Render:
 *   QAWAFEL_API_URL = https://qawafel.onrender.com/api/...
 *   QAWAFEL_API_KEY = المفتاح
 *
 * شكل الشحنة اللي بنبعتها مبني على أعمدة قوافل (استيراد بوسطة):
 * اسم العميل، تليفون، المدينة، العنوان، المنطقة، قيمة التحصيل، وصف الشحنة، ملاحظات
 */

function buildShipment(order) {
  const itemsText = order.items
    .map((i) => `${i.name} × ${i.qty}${i.size ? ` — مقاس ${i.size}` : ''}${i.color ? ` — ${i.color}` : ''}`)
    .join(' / ');

  return {
    customerName: order.customer.name,
    phone: order.customer.phone,
    city: order.customer.governorate, // المحافظة
    address: order.customer.address,
    region: '', // المنطقة بتتحدد في قوافل بعد إضافة المحافظة
    codAmount: order.total, // الدفع عند الاستلام
    description: itemsText,
    notes: order.customer.notes || '',
    externalId: `dibo-${order.number}`,
    source: 'dibo-store'
  };
}

async function pushOrderToQawafel(order, settings) {
  const cfg = (settings && settings.qawafel) || {};
  const url = process.env.QAWAFEL_API_URL || cfg.apiUrl || '';
  const key = process.env.QAWAFEL_API_KEY || '';

  if (!cfg.enabled || !url) return { pushed: false, reason: 'disabled' };
  if (typeof fetch !== 'function') return { pushed: false, reason: 'fetch-unavailable' };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(key ? { Authorization: `Bearer ${key}` } : {})
      },
      body: JSON.stringify(buildShipment(order)),
      signal: controller.signal
    });
    if (!res.ok) return { pushed: false, reason: `http-${res.status}` };
    return { pushed: true };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { pushOrderToQawafel, buildShipment };
