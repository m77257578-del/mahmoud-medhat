/* ==========================================================
   1) نعلّم الصفحة إن الجافاسكريبت شغال
      ده بيخلي الـ CSS يخفي العناصر الأول وبعدين نظهرها بالتدريج
   ========================================================== */
document.documentElement.classList.add('js');

const $ = (s, p = document) => p.querySelector(s);
const $$ = (s, p = document) => [...p.querySelectorAll(s)];

/* ==========================================================
   1.5) الترجمة (عربي / English)
        النص العربي هو الأصل في الـ HTML، والترجمة في i18n.js
        بنلف على كل النصوص مرة واحدة ونحفظ أصلها، وبعدين نبدّل بينهم
   ========================================================== */
const dict = window.I18N_EN || {};
const root = document.documentElement;
let lang = root.lang === 'en' ? 'en' : 'ar';
// دالة بترجم أي نص ديناميكي (زي رسايل التنبيه) حسب اللغة الحالية
const t = (s) => (lang === 'en' && dict[s]) || s;

const textNodes = new Map();   // العقدة النصية ← أصلها العربي
const attrNodes = [];          // [العنصر, اسم الخاصية, الأصل العربي]

(function collect() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    if (n.parentElement.closest('script, style, [data-no-i18n]')) continue;
    if (dict[n.nodeValue.trim()]) textNodes.set(n, n.nodeValue);
  }
  // الخصائص اللي فيها نص: alt و aria-label و title
  $$('[alt], [aria-label], [title]').forEach(el => {
    if (el.closest('[data-no-i18n]')) return;
    ['alt', 'aria-label', 'title'].forEach(a => {
      const v = el.getAttribute(a);
      if (v && dict[v]) attrNodes.push([el, a, v]);
    });
  });
})();

// نص الصفحة الأصلي (عنوان ووصف) عشان نرجعله
const meta = (sel) => document.querySelector(sel);
const orig = {
  title: document.title,
  desc: meta('meta[name="description"]').content
};

function applyLang(next) {
  lang = next;
  root.lang = lang;
  root.dir = lang === 'en' ? 'ltr' : 'rtl';

  textNodes.forEach((original, node) => {
    const key = original.trim();
    node.nodeValue = lang === 'en' ? original.replace(key, dict[key]) : original;
  });
  attrNodes.forEach(([el, a, original]) => el.setAttribute(a, lang === 'en' ? dict[original] : original));

  // عنوان الصفحة والوصف
  const ttl = lang === 'en' ? dict.__title : orig.title;
  const dsc = lang === 'en' ? dict.__desc : orig.desc;
  document.title = ttl;
  ['meta[name="description"]', 'meta[property="og:description"]', 'meta[name="twitter:description"]']
    .forEach(s => { const m = meta(s); if (m) m.content = dsc; });
  ['meta[property="og:title"]', 'meta[name="twitter:title"]']
    .forEach(s => { const m = meta(s); if (m) m.content = ttl; });

  updateToolLabels();
}

/* ==========================================================
   1.6) الوضع الليلي
   ========================================================== */
const langBtn = $('#langBtn');
const themeBtn = $('#themeBtn');

function updateToolLabels() {
  const dark = root.dataset.theme === 'dark';
  $('#langLabel').textContent = lang === 'en' ? 'ع' : 'EN';
  langBtn.setAttribute('aria-label', lang === 'en' ? 'التبديل إلى العربية' : 'Switch to English');
  langBtn.title = langBtn.getAttribute('aria-label');
  themeBtn.setAttribute('aria-label', lang === 'en' ? (dark ? 'Light mode' : 'Dark mode') : (dark ? 'الوضع النهاري' : 'الوضع الليلي'));
  themeBtn.title = themeBtn.getAttribute('aria-label');
}

function setTheme(theme, save) {
  root.dataset.theme = theme;
  // لون شريط المتصفح على الموبايل
  const tc = meta('meta[name="theme-color"]');
  if (tc) tc.content = theme === 'dark' ? '#0a0f1f' : '#052a6e';
  if (save) { try { localStorage.setItem('theme', theme); } catch (e) {} }
  updateToolLabels();
}

themeBtn.addEventListener('click', () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true));
langBtn.addEventListener('click', () => {
  const next = lang === 'ar' ? 'en' : 'ar';
  try { localStorage.setItem('lang', next); } catch (e) {}
  applyLang(next);
});

// تشغيل أولي حسب المحفوظ (السكربت اللي في الـ head ظبط الاتجاه والثيم)
setTheme(root.dataset.theme || 'light', false);
applyLang(lang);

/* ==========================================================
   2) الظهور التدريجي مع السكرول
      IntersectionObserver بيراقب كل عنصر عليه reveal،
      ولما يدخل الشاشة بنضيف عليه visible فيظهر بالأنيميشن
   ========================================================== */
const revealEls = $$('.reveal');

// نحط التأخير (data-d) في متغير CSS عشان يعمل تتابع شيك بين العناصر
revealEls.forEach(el => el.style.setProperty('--delay', (el.dataset.d || 0) + 'ms'));

function startReveal() {
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('visible');
        // بعد ما الأنيميشن يخلص (التأخير + ثانية) نضيف done عشان الهوفر يشتغل صح
        const t = e.target;
        setTimeout(() => t.classList.add('done'), (+t.dataset.d || 0) + 1000);
        io.unobserve(e.target);          // بيظهر مرة واحدة بس ومنراقبوش تاني
      }
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
  revealEls.forEach(el => io.observe(el));
} else {
  // متصفح قديم: نظهر كل حاجة على طول
  revealEls.forEach(el => el.classList.add('visible', 'done'));
}
}

/* ==========================================================
   2.5) مقدمة الدخول: بتشتغل مرة واحدة في الجلسة
        الأنيميشن الأساسي بيظهر بعد ما المقدمة تتفتح، عشان ميبانش وراها
   ========================================================== */
const intro = $('#intro');
if (root.classList.contains('intro-on') && intro) {
  let finished = false;
  const bar = $('#introBar');
  const pct = $('#introPct');
  const status = $('#introStatus');
  const STEPS = ['HTML', 'CSS', 'JavaScript', 'PHP', 'SQL'];   // اللغات اللي بتتحمّل بالتتابع
  const DURATION = 2800;                               // مدة العداد بالمللي ثانية

  const endIntro = () => {
    if (finished) return;
    finished = true;
    bar.style.width = '100%'; pct.textContent = '100%'; status.textContent = 'Ready ✓';
    intro.classList.add('open');                       // الستارة تتفتح
    setTimeout(startReveal, 500);                      // نبدأ ظهور الهيرو والستارة بتتحرك
    setTimeout(() => {
      root.classList.remove('intro-on');               // نشيل المقدمة خالص
      try { sessionStorage.setItem('introSeen', '1'); } catch (e) {}
    }, 1200);
  };

  // العداد: الشريط والنسبة بيزيدوا مع الوقت بحركة ناعمة (بتبطّأ في الآخر)
  const t0 = performance.now();
  (function tick(now) {
    if (finished) return;
    const p = Math.min((now - t0) / DURATION, 1);
    const eased = 1 - Math.pow(1 - p, 2);
    bar.style.width = (eased * 100) + '%';
    pct.textContent = Math.round(eased * 100) + '%';
    status.textContent = 'Loading ' + STEPS[Math.min(Math.floor(p * STEPS.length), STEPS.length - 1)] + '…';
    if (p < 1) requestAnimationFrame(tick); else setTimeout(endIntro, 200);
  })(t0);

  intro.addEventListener('click', endIntro);           // الزائر يدوس عشان يتخطاها
} else {
  startReveal();                                       // مفيش مقدمة: نبدأ على طول
}

/* ==========================================================
   3) الهيدر وشريط التقدم والرابط النشط
   ========================================================== */
const header = $('#header');
const progress = $('#progress');
const links = $$('.nav a[href^="#"]');
const sections = links.map(a => $(a.getAttribute('href'))).filter(Boolean);

function onScroll() {
  const y = window.scrollY;
  // الهيدر ياخد خلفية بعد شوية سكرول
  header.classList.toggle('scrolled', y > 40);

  // عرض شريط التقدم = نسبة اللي اتسكرول من الصفحة
  const max = document.documentElement.scrollHeight - window.innerHeight;
  progress.style.width = (max > 0 ? (y / max) * 100 : 0) + '%';

  // نعرف إحنا في أنهي قسم ونلوّن رابطه
  let current = sections[0];
  sections.forEach(s => { if (s.offsetTop - 140 <= y) current = s; });
  links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + current.id));
}
// requestAnimationFrame عشان السكرول يفضل ناعم من غير تقل
let ticking = false;
window.addEventListener('scroll', () => {
  if (!ticking) { requestAnimationFrame(() => { onScroll(); ticking = false; }); ticking = true; }
}, { passive: true });
onScroll();

/* ==========================================================
   4) قايمة الموبايل (الهمبرجر)
   ========================================================== */
const burger = $('#burger');
const nav = $('#nav');

function toggleMenu(open) {
  burger.classList.toggle('open', open);
  nav.classList.toggle('open', open);
  burger.setAttribute('aria-expanded', open);
  // لو القايمة مفتوحة والهيدر شفاف، نديله خلفية عشان القايمة تبان كويس
  header.classList.toggle('scrolled', open || window.scrollY > 40);
}
burger.addEventListener('click', () => toggleMenu(!nav.classList.contains('open')));
// أي رابط تدوس عليه القايمة تتقفل
links.forEach(a => a.addEventListener('click', () => toggleMenu(false)));
// زرار Esc يقفل القايمة
document.addEventListener('keydown', e => { if (e.key === 'Escape') toggleMenu(false); });
// لو الشاشة كبرت القايمة ترجع لوضعها الطبيعي
window.addEventListener('resize', () => { if (window.innerWidth > 1023) toggleMenu(false); });

/* السنة في الفوتر بتتحدث لوحدها */
$('#year').textContent = new Date().getFullYear();

/* ==========================================================
   5) رسالة النت: تظهر لما يقطع وتظهر لما يرجع
   ========================================================== */
const toast = $('#netToast');
let toastTimer;
function showToast(msg, sticky) {
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  if (!sticky) toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
}
window.addEventListener('offline', () => showToast(t('مفيش إنترنت، الموقع شغال من الذاكرة'), true));
window.addEventListener('online', () => showToast(t('الإنترنت رجع')));

/* ==========================================================
   6) زرار تثبيت التطبيق
      المتصفح بيبعت حدث beforeinstallprompt لما التثبيت يبقى متاح،
      بنحفظه ونظهر الزرار، ولما حد يدوس بنفتح نافذة التثبيت
   ========================================================== */
let deferredPrompt;
const installBtns = $$('.js-install');                       // زرار الهيرو + زرار القايمة
const iosHint = $('#iosHint');

// هل التطبيق شغال متثبت بالفعل؟ (أندرويد/كمبيوتر = display-mode، آيفون = navigator.standalone)
const isStandalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
// آيفون/آيباد: سفاري مفيهوش beforeinstallprompt فهنشرح الخطوات بدل التثبيت المباشر
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const showInstall = () => installBtns.forEach(b => (b.hidden = false));
const hideInstall = () => installBtns.forEach(b => (b.hidden = true));

// علامة "اتثبّت" في الجهاز: عشان الزرار ميرجعش يظهر كل مرة بعد التثبيت
const getFlag = () => { try { return localStorage.getItem('appInstalled') === '1'; } catch (e) { return false; } };
const setFlag = (v) => { try { v ? localStorage.setItem('appInstalled', '1') : localStorage.removeItem('appInstalled'); } catch (e) {} };

// الزرار بيظهر دايما (إلا لو متثبت)، عشان لو المتصفح مبعتش حدث التثبيت نشرح الخطوات يدوي
if (isStandalone || getFlag()) hideInstall(); else showInstall();

// المتصفح بيبعت الحدث ده لما التثبيت يبقى متاح (أندرويد وكروم/إيدج على الكمبيوتر)
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();             // نمنع الشريط الافتراضي بتاع المتصفح
  deferredPrompt = e;
  setFlag(false);                 // الحدث ده معناه إنه مش متثبت دلوقتي
  if (!isStandalone) showInstall();
});

// رسالة الشرح المناسبة لنوع الجهاز (لو التثبيت المباشر مش متاح)
function manualHint() {
  const msg = isIOS
    ? 'لتثبيت التطبيق على الآيفون: اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»'
    : /android/i.test(navigator.userAgent)
      ? 'لتثبيت التطبيق: افتح قائمة المتصفح (⋮) ثم اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»'
      : 'لتثبيت التطبيق: اضغط أيقونة التثبيت في شريط العنوان أعلى المتصفح، أو من قائمة المتصفح اختر «تثبيت»';
  $('#iosText').textContent = t(msg) + (isIOS ? '' : ' ' + t('لو كنت ثبّتّه قبل كده افتحه من الشاشة الرئيسية أو من قائمة التطبيقات.'));
  iosHint.hidden = false;
}

installBtns.forEach(btn => btn.addEventListener('click', async () => {
  if (deferredPrompt) {
    deferredPrompt.prompt();                                  // نفتح نافذة التثبيت مباشرة
    const choice = await deferredPrompt.userChoice;
    deferredPrompt = null;
    if (choice.outcome === 'accepted') { setFlag(true); hideInstall(); }   // وافق: نخفي الزرار
  } else {
    manualHint();                                             // مفيش تثبيت مباشر: نشرح الخطوات
  }
}));
$('#iosClose').addEventListener('click', () => (iosHint.hidden = true));

// بعد ما التطبيق يتثبت (من أي طريقة) نخفي الزراير ونقول للمستخدم
window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  setFlag(true);
  hideInstall();
  iosHint.hidden = true;
  showToast(t('تم تثبيت التطبيق'));
});

/* ==========================================================
   7) تسجيل السيرفس ووركر: ده اللي بيخلي الموقع يشتغل من غير نت
      ملحوظة: بيشتغل بس على https (وفيرسال بيدي https تلقائي) أو localhost
   ========================================================== */
if ('serviceWorker' in navigator) {
  // لو كان فيه سيرفس ووركر قديم وجه واحد جديد، نعمل ريلود مرة واحدة عشان الملفات الجديدة تتحمل
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloaded) { reloaded = true; location.reload(); }
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(err => console.log('SW error:', err));
  });
}
