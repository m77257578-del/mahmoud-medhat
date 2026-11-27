/* ==========================================================
   السيرفس ووركر: بيحفظ الموقع كله في الجهاز عشان يشتغل من غير إنترنت
   (الصفحة والتصميم والصور والخطوط وأيقونات فونت أوسم)
   ========================================================== */

// لما تعدل في الموقع غيّر الرقم (v4 ← v5) عشان الناس تاخد النسخة الجديدة
const CACHE = 'mahmoud-v9';

// ملفات الموقع نفسه
const CORE = [
  './', './style.css', './script.js', './i18n.js', './manifest.json',
  './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png',
  './image/my%20photo.jpeg', './image/quran.jpeg', './image/web.jpeg',
  './image/class.jpeg', './image/code.jpeg', './image/study.jpeg', './image/science.jpeg'
];

// ملفات التصميم الخارجية (فونت أوسم وخط Cairo)، ومنها هنطلّع ملفات الخطوط
const CDN_CSS = [
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css',
  'https://fonts.googleapis.com/css2?family=Cairo:wght@300;400;500;600;700;800&display=swap'
];

/* بنقرا ملف الـ CSS ونطلّع منه لينكات الخطوط (woff2) ونحفظها كمان،
   عشان الأيقونات والخط يظهروا حتى لو أول مرة تفتح الموقع وبعدها النت يقطع */
async function cacheCdn(cache) {
  for (const url of CDN_CSS) {
    try {
      const res = await fetch(url);
      await cache.put(url, res.clone());
      const css = await res.text();
      const fonts = [...css.matchAll(/url\(["']?([^)"']+?)["']?\)/g)]
        .map(m => m[1])
        .filter(u => !u.startsWith('data:'))
        .map(u => new URL(u, url).href);
      await Promise.all([...new Set(fonts)].map(f => cache.add(f).catch(() => {})));
    } catch (e) { /* لو فشل هيتحفظ وقت الاستخدام العادي */ }
  }
}

/* ---------- التثبيت: نحفظ كل حاجة ---------- */
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // كل ملف لوحده عشان لو صورة ناقصة الباقي يتحفظ عادي
    await Promise.all(CORE.map(u => cache.add(u).catch(() => {})));
    await cacheCdn(cache);
  })());
  self.skipWaiting();
});

/* ---------- التفعيل: نمسح الكاش القديم ---------- */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* ---------- كل طلب بيعدي من هنا ---------- */
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  // فتح صفحة: النت الأول (عشان التحديثات)، ولو مفيش نت نجيب الصفحة المحفوظة
  // ملحوظة: الرد اللي جاي من تحويل (redirect) مينفعش نرجعه للمتصفح من الكاش، فبنتجنب نخزنه
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res.ok && !res.redirected) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put('./', copy));
          }
          return res;
        })
        .catch(async () => {
          const r = await caches.match('./', { ignoreSearch: true });
          if (!r) return Response.error();
          // نعمل نسخة نضيفة من الرد عشان نضمن إنها مش معلّمة كـ redirected
          return r.redirected ? new Response(await r.blob(), { status: 200, headers: r.headers }) : r;
        })
    );
    return;
  }

  const sameSite = new URL(req.url).origin === self.location.origin;

  // ملفات الموقع نفسه (CSS وJS وصور): من النت الأول عشان أي تعديل يظهر فورا،
  // ولو مفيش نت نجيبها من الكاش
  if (sameSite) {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || Response.error()))
    );
    return;
  }

  // ملفات خارجية (خطوط وأيقونات): من الكاش فورا ونحدّثها في الخلفية
  event.respondWith(
    caches.match(req).then(cached => {
      const network = fetch(req)
        .then(res => {
          if (res && (res.status === 200 || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached || Response.error());
      return cached || network;
    })
  );
});
