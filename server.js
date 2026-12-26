/**
 * متجر Moon — سيرفر بسيط (Node + Express)
 * ----------------------------------------
 * بيقدم الموقع الثابت (public/) وواجهة صغيرة للأوردرات:
 *   GET  /api/products        المنتجات + إعدادات المتجر
 *   POST /api/orders          إنشاء أوردر جديد
 *   GET  /api/orders/:ref     ملخص أوردر بمرجعه العشوائي (لصفحة التأكيد)
 *   GET  /healthz             فحص إن السيرفر شغال
 *
 * الأوردرات بتتخزن في data/orders.json. على خطة Render المجانية القرص
 * مؤقت (بيتصفّر مع كل نشر/إعادة تشغيل) — للاستخدام الحقيقي نحتاج قاعدة
 * بيانات، أو نبعتها لقوافل (lib/qawafel.js).
 */
const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { pushOrderToQawafel } = require('./lib/qawafel');

const app = express();
// Render بيحط بروكسي قدام السيرفر، فبنثق فيه عشان req.ip يبقى IP العميل الحقيقي
app.set('trust proxy', 1);

const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8'));
  } catch (err) {
    if (fallback !== undefined) return fallback;
    throw err;
  }
}

const catalog = readJson('products.json');
const settings = readJson('settings.json');
const products = catalog.products;

const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
let orderBook = readJson('orders.json', { next: 1001, items: [] });
if (!orderBook.items) orderBook.items = [];
if (!orderBook.next) orderBook.next = 1001;

function saveOrders() {
  try {
    fs.writeFileSync(ORDERS_FILE, JSON.stringify(orderBook, null, 2));
    return true;
  } catch (err) {
    console.error('[orders] تعذّر حفظ الأوردر على القرص:', err.message);
    return false;
  }
}

// مرجع عام عشوائي للأوردر: ده اللي بيتعرض في اللينك بدل الرقم المتسلسل.
// 18 بايت = 24 حرف، يعني مستحيل حد يخمّنه.
function newOrderRef() {
  return crypto.randomBytes(18).toString('base64url');
}

// كود قصير بيتعرض للعميل — 8 حروف/أرقام إنجليزي، من غير رموز عشان يتقرأ بسهولة
function newOrderCode() {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

function publicCode(order) {
  return String((order && order.code) || '').toUpperCase();
}

app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

// ---------- الحسابات ----------

function priceForQty(product, qty) {
  const offers = product.offers || [];
  const exact = offers.find((o) => o.qty === qty);
  if (exact) return exact.total;
  if (!offers.length) return product.price * qty;
  const best = offers.slice().sort((a, b) => b.qty - a.qty)[0];
  const unit = best.total / best.qty;
  return Math.round(unit * qty);
}

function shippingFor(governorate, subtotal) {
  if (settings.freeShippingOver && subtotal >= settings.freeShippingOver) return 0;
  const table = settings.shipping || {};
  const value = table[governorate];
  return typeof value === 'number' ? value : settings.shippingDefault || 0;
}

// ---------- API ----------

app.get('/api/products', (req, res) => {
  res.json({
    brand: catalog.brand,
    products,
    settings: {
      currency: settings.currency,
      whatsapp: settings.whatsapp,
      whatsappIsPlaceholder: settings.whatsappIsPlaceholder,
      freeShippingOver: settings.freeShippingOver,
      shipping: settings.shipping,
      shippingDefault: settings.shippingDefault,
      deliveryNote: settings.deliveryNote,
      governorates: Object.keys(settings.shipping || {})
    }
  });
});

const phoneRe = /^01[0125][0-9]{8}$/;
const hits = new Map(); // rate limit بسيط: 10 أوردرات كل 10 دقايق لكل IP

app.post('/api/orders', async (req, res) => {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  if (recent.length >= 10) {
    return res.status(429).json({ ok: false, error: 'عدد كبير من الطلبات، جرّب تاني بعد شوية.' });
  }

  const body = req.body || {};
  const customer = body.customer || {};
  const items = Array.isArray(body.items) ? body.items : [];

  const name = String(customer.name || '').trim();
  const phone = String(customer.phone || '').replace(/[\s-]/g, '');
  const governorate = String(customer.governorate || '').trim();
  const address = String(customer.address || '').trim();
  const notes = String(customer.notes || '').trim();

  const errors = {};
  if (name.length < 2) errors.name = 'اكتب الاسم بالكامل';
  if (!phoneRe.test(phone)) errors.phone = 'اكتب رقم موبايل مصري صحيح (مثال: 01012345678)';
  const shippingTable = settings.shipping || {};
  if (!Object.prototype.hasOwnProperty.call(shippingTable, governorate)) errors.governorate = 'اختار المحافظة';
  if (address.length < 10) errors.address = 'اكتب العنوان بالتفصيل (الشارع والعمارة)';
  if (!items.length) errors.items = 'السلة فاضية';
  if (Object.keys(errors).length) return res.status(400).json({ ok: false, errors });

  const lines = [];
  for (const raw of items.slice(0, 20)) {
    const product = products.find((p) => p.slug === raw.slug);
    if (!product) return res.status(400).json({ ok: false, errors: { items: 'فيه منتج مش موجود' } });
    const qty = Math.max(1, Math.min(20, parseInt(raw.qty, 10) || 1));
    const size = String(raw.size || '');
    const color = String(raw.color || '');
    const sizeOk = !product.sizes || !product.sizes.length || product.sizes.some((s) => s.value === size);
    const colorOk = !product.colors || !product.colors.length || product.colors.some((c) => c.name === color);
    if (!sizeOk || !colorOk) return res.status(400).json({ ok: false, errors: { items: 'اختار المقاس واللون' } });
    lines.push({
      slug: product.slug,
      name: product.name,
      size,
      color,
      qty,
      unitPrice: Math.round(priceForQty(product, qty) / qty),
      lineTotal: priceForQty(product, qty)
    });
  }

  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const shipping = shippingFor(governorate, subtotal);
  const total = subtotal + shipping;

  const order = {
    number: orderBook.next++, // داخلي بس
    ref: newOrderRef(),
    code: newOrderCode(),
    createdAt: new Date().toISOString(),
    customer: { name, phone, governorate, address, notes },
    items: lines,
    subtotal,
    shipping,
    total,
    payment: 'cod',
    status: 'new'
  };

  orderBook.items.push(order);
  if (!saveOrders()) {
    // لو الحفظ فشل، بنرجّع الخطأ ومبنقولش للعميل إن الأوردر اتسجل
    orderBook.items.pop();
    orderBook.next = order.number;
    return res.status(500).json({ ok: false, error: 'تعذّر تسجيل الأوردر. جرّب تاني أو كلمنا على واتساب.' });
  }
  recent.push(now);
  hits.set(ip, recent);

  // المرحلة الثانية: تصدير الأوردر لقوافل (مقفول لحد ما يظبط الرابط)
  pushOrderToQawafel(order, settings)
    .then((result) => {
      if (result.pushed) {
        order.qawafel = { pushed: true, at: new Date().toISOString() };
        saveOrders();
      }
    })
    .catch((err) => console.error('[qawafel] فشل تصدير الأوردر:', err.message));

  res.status(201).json({ ok: true, ref: order.ref, code: publicCode(order), subtotal, shipping, total });
});

app.get('/api/orders/:ref', (req, res) => {
  const ref = String(req.params.ref || '');
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(ref)) return res.status(404).json({ ok: false, error: 'الأوردر مش موجود' });
  const order = orderBook.items.find((o) => o.ref === ref);
  if (!order) return res.status(404).json({ ok: false, error: 'الأوردر مش موجود' });
  res.json({
    ok: true,
    order: {
      code: publicCode(order),
      createdAt: order.createdAt,
      customer: { name: order.customer.name, governorate: order.customer.governorate },
      items: order.items,
      subtotal: order.subtotal,
      shipping: order.shipping,
      total: order.total,
      status: order.status
    }
  });
});

app.get('/healthz', (req, res) => res.type('text').send('ok'));

// ---------- الموقع الثابت ----------

// اسم البراند بيتحط في مكان واحد: data/products.json → brand
// وبيتحقن في صفحات HTML هنا ({{brandName}} / {{brandLatin}} / {{brandTagline}})
const brand = catalog.brand || {};
const HTML_ROOT = path.join(__dirname, 'public');

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const file = req.path === '/' ? 'index.html' : req.path.replace(/^\/+/, '');
  if (!/^[\w.-]+\.html$/.test(file)) return next();
  const full = path.join(HTML_ROOT, file);
  if (!fs.existsSync(full)) return next();
  const html = fs
    .readFileSync(full, 'utf8')
    .replace(/\{\{brandName\}\}/g, brand.name || '')
    .replace(/\{\{brandLatin\}\}/g, brand.latin || '')
    .replace(/\{\{brandTagline\}\}/g, brand.tagline || '');
  res.type('html').send(html);
});

app.use(
  express.static(path.join(__dirname, 'public'), {
    extensions: ['html'],
    setHeaders(res, filePath) {
      if (/\.(svg|woff2|css|js|jpg|png|webp)$/.test(filePath)) {
        res.setHeader('Cache-Control', 'public, max-age=86400');
      }
    }
  })
);

app.use((req, res) => res.status(404).sendFile(path.join(__dirname, 'public', '404.html')));

app.listen(PORT, () => console.log(`Moon store شغال على بورت ${PORT}`));
