const $ = id => document.getElementById(id);
const VERSION = 'v1.1.0';
const SESSION_KEY = 'wasla.demo.session';
const LANGUAGE_KEY = 'wasla.demo.language';
const accountKey = mobile => `wasla.demo.account.${mobile}`;

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
let lang = (read(LANGUAGE_KEY) ?? read('wasla-demo')?.lang) === 'ar' ? 'ar' : 'en';
let account = read(accountKey(read(SESSION_KEY)));
let page = account ? 'home' : 'welcome';
let pending = null;
let busy = false;
let tested = false;
let chat = [];
let coverage = '';
let installPrompt;

const t = (en, ar) => lang === 'ar' ? ar : en;
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const ltr = value => `<bdi dir="ltr">${esc(value)}</bdi>`;
const button = (label, action, css = '') =>
  `<button type="button" class="${css}" data-action="${action}">${label}</button>`;
const card = content => `<section class="card">${content}</section>`;
const freshService = () => ({ selectedPlan: null, activePlan: null, paid: false, scenario: 'normal', tickets: [] });
const plans = [
  ['Essential', 'أساسية', 50, 200, 299],
  ['Everyday', 'يومية', 100, 400, 449],
  ['Max', 'ماكس', 200, 800, 699]
];
const nav = [
  ['home', 'Home', 'الرئيسية'], ['plans', 'Plans', 'الباقات'], ['billing', 'Billing', 'الفواتير'],
  ['support', 'Support', 'الدعم'], ['coverage', 'Coverage', 'التغطية'], ['profile', 'My profile', 'ملفي'],
  ['more', 'Settings', 'الإعدادات']
];
const scenarios = {
  normal: ['No known outage', 'لا توجد أعطال معروفة', 'No faults in this simulation.', 'لا توجد أعطال في هذه المحاكاة.'],
  wifi: ['Weak home Wi-Fi', 'إشارة الواي فاي ضعيفة', 'Try moving closer to the router or using an Ethernet cable.', 'اقترب من الراوتر أو جرّب كابل إيثرنت.'],
  outage: ['Local service outage', 'انقطاع الخدمة في المنطقة', 'Estimated restoration in this simulation is 45–90 minutes.', 'الوقت التقديري لعودة الخدمة في المحاكاة هو ٤٥ إلى ٩٠ دقيقة.'],
  upstream: ['Service congestion', 'ازدحام في الشبكة', 'Speeds may be lower than usual in this simulation.', 'قد تكون السرعة أقل من المعتاد في هذه المحاكاة.']
};
const status = () => t(...scenarios[account.service.scenario].slice(0, 2));
const statusDetail = () => t(...scenarios[account.service.scenario].slice(2));
const serviceError = () => t('The demo data could not be saved in this browser.', 'تعذّر حفظ البيانات التجريبية في هذا المتصفح.');
const demoNotice = () => t(
  'Local demo. Use fictional details, sample files and a demo password. Authentication and verification are simulations and are unsuitable for production.',
  'نسخة تجريبية محلية. استخدم بيانات وهمية وملفات نموذجية وكلمة مرور تجريبية. تسجيل الدخول والتحقق محاكاة وغير مناسبين للاستخدام الفعلي.'
);

function input(label, name, attributes = '') {
  return `<label>${label}<input name="${name}" ${attributes} required></label>`;
}

function mobileInput() {
  return input(t('Mobile number', 'رقم المحمول'), 'mobile', 'type="tel" dir="ltr" autocomplete="username" maxlength="24"');
}

function newPasswordFields() {
  const attributes = 'type="password" autocomplete="new-password" minlength="8" maxlength="128"';
  return input(t('Demo password (at least 8 characters)', 'كلمة مرور تجريبية (٨ أحرف على الأقل)'), 'password', attributes) +
    input(t('Confirm password', 'تأكيد كلمة المرور'), 'confirm', attributes);
}

function errorSlot() {
  return '<p class="error" id="message" role="alert" hidden></p>';
}

function showError(message) {
  $('message').textContent = message;
  $('message').hidden = false;
}

function renderWelcome() {
  return `<section class="hero welcome">
    <h1>${t('Life is better connected.', 'الحياة أحلى لما نكون متصلين.')}</h1>
    <h2>${t('Internet that works for you.', 'إنترنت يناسبك.')}</h2>
    <p>${t('Clear prices, reliable connections and support when you need it.', 'أسعار واضحة واتصال موثوق ودعم وقت ما تحتاجه.')}</p>
    <div class="actions">${button(t('Log in', 'تسجيل الدخول'), 'go:login')}
      ${button(t('Create an account', 'إنشاء حساب'), 'go:signup', 'secondary')}</div>
  </section>`;
}

function renderLogin() {
  return `<h1>${t('Log in', 'تسجيل الدخول')}</h1>${card(`<form id="login">
    ${mobileInput()}
    ${input(t('Demo password', 'كلمة المرور التجريبية'), 'password', 'type="password" autocomplete="current-password" maxlength="128"')}
    ${errorSlot()}<button>${t('Log in', 'تسجيل الدخول')}</button>
  </form>`)}${button(t('Back to welcome', 'العودة إلى الترحيب'), 'go:welcome', 'secondary')}`;
}

function renderSignup() {
  const sampleAttributes = 'type="file" accept="image/*,application/pdf"';
  return `<h1>${t('Create an account', 'إنشاء حساب')}</h1>${card(`<form id="signup" autocomplete="off">
    <fieldset><legend>${t('Personal details', 'البيانات الشخصية')}</legend><div class="grid">
      ${input(t('Full name', 'الاسم الكامل'), 'name', 'maxlength="100"')}
      ${input(t('Date of birth', 'تاريخ الميلاد'), 'birth', 'type="date"')}
      ${mobileInput()}
      ${input(t('Email address', 'البريد الإلكتروني'), 'email', 'type="email" dir="ltr" maxlength="160"')}
    </div>${input(t('Residential address', 'عنوان السكن'), 'address', 'maxlength="200"')}</fieldset>
    <fieldset><legend>${t('Sample identity documents', 'نماذج مستندات الهوية')}</legend>
      <p>${t('Choose three fictional image or PDF files. Files stay in the picker and are discarded on submission.', 'اختر ثلاثة ملفات صور أو PDF وهمية. تبقى الملفات في أداة الاختيار وتُستبعد عند إرسال النموذج.')}</p>
      ${input(t('National ID front', 'وجه بطاقة الرقم القومي'), 'idFront', sampleAttributes)}
      ${input(t('National ID back', 'ظهر بطاقة الرقم القومي'), 'idBack', sampleAttributes)}
      ${input(t('Passport', 'جواز السفر'), 'passport', sampleAttributes)}
    </fieldset>
    <fieldset><legend>${t('Login details', 'بيانات تسجيل الدخول')}</legend>${newPasswordFields()}</fieldset>
    ${errorSlot()}<button>${t('Submit for demo verification', 'الإرسال للتحقق التجريبي')}</button>
  </form>`)}${button(t('Back to welcome', 'العودة إلى الترحيب'), 'go:welcome', 'secondary')}`;
}

function renderPending() {
  return `<h1>${t('Verification pending', 'التحقق قيد الانتظار')}</h1>${card(`
    <p>${t('Your sample application is ready for simulated review. Your account will be created after demo approval.', 'طلبك التجريبي جاهز للمراجعة المحاكية. يُنشأ الحساب بعد الموافقة التجريبية.')}</p>
    ${errorSlot()}<div class="actions">
    ${button(t('Approve (demo only)', 'الموافقة (للعرض فقط)'), 'approve', 'secondary compact')}
    ${button(t('Cancel application', 'إلغاء الطلب'), 'cancel', 'secondary compact')}</div>`)} `;
}

function renderHome() {
  const { profile, service, id } = account;
  const greeting = `<h1>${t('Welcome,', 'مرحباً،')} <bdi>${esc(profile.name)}</bdi></h1>
    <p>${t('Customer number', 'رقم العميل')} ${ltr(id)}</p>`;
  if (service.activePlan === null) {
    return `${greeting}<section class="hero"><h2>${t('No active internet subscription', 'لا يوجد اشتراك إنترنت نشط')}</h2>
      <p>${t('Check your area or explore Wasla home internet plans.', 'تحقق من منطقتك أو تصفح باقات وصلة للإنترنت المنزلي.')}</p>
      <div class="actions">${button(t('Check coverage', 'تحقق من التغطية'), 'go:coverage')}
        ${button(t('Explore plans', 'تصفح الباقات'), 'go:plans', 'secondary')}</div></section>
      ${card(`<h2>${t('Need help getting started?', 'تحتاج مساعدة للبدء؟')}</h2>${button(t('Contact support', 'تواصل مع الدعم'), 'go:support')}`)}`;
  }
  const [en, ar, speed, quota, price] = plans[service.activePlan];
  return `${greeting}<section class="hero"><small>${t('HOME INTERNET · DEMO', 'الإنترنت المنزلي · تجريبي')}</small>
    <h2>${status()}</h2><p>${statusDetail()}</p><p><bdi>${esc(profile.address)}</bdi></p>
    ${button(t('Connection diagnostics', 'تشخيص الاتصال'), 'diagnostics')}</section>
    <div class="grid">
      ${card(`<h2>${t('Your plan', 'باقتك')}</h2><div class="metric">${ltr(`${speed} Mbps`)}</div><p>${t(en, ar)}</p>
        ${button(t('Manage plan', 'إدارة الباقة'), 'go:plans')}`)}
      ${card(`<h2>${t('Monthly bill', 'الفاتورة الشهرية')}</h2><div class="metric">${ltr(`${price} EGP`)}</div>
        <p>${service.paid ? t('Demo paid', 'مدفوعة تجريبياً') : t('Due on the 25th', 'تستحق يوم ٢٥')}</p>
        ${button(t('View bill', 'عرض الفاتورة'), 'go:billing')}`)}
    </div>${card(`<h2>${t('Data usage', 'استهلاك الإنترنت')}</h2><div class="metric">${ltr(`142 / ${quota} GB`)}</div>
      <div class="track"><div class="fill" style="width:${142 / quota * 100}%"></div></div>
      <p>${ltr(`${quota - 142} GB`)} ${t('remaining · 12 days left', 'متبقي · ١٢ يوماً')}</p>`)}
    ${card(`<h2>${t('How can we help?', 'كيف نساعدك؟')}</h2>${button(t('Report a problem', 'الإبلاغ عن مشكلة'), 'go:support')}`)}`;
}

function renderPlans() {
  const { profile, service } = account;
  return `<h1>${t('Simple plans. Clear prices.', 'باقات بسيطة وأسعار واضحة.')}</h1>
    <p>${t('Service address', 'عنوان الخدمة')} · <bdi>${esc(profile.address)}</bdi></p>${errorSlot()}
    ${plans.map(([en, ar, speed, quota, price], index) => {
      const active = service.activePlan === index;
      const selected = !active && service.selectedPlan === index;
      return `<section class="card ${active || selected ? 'selected' : ''}">
        <h2>${t(en, ar)}</h2><div class="metric">${ltr(`${speed} Mbps`)}</div>
        <p>${ltr(`${quota} GB`)} / ${t('month', 'شهر')}</p>
        <div class="line"><strong>${ltr(`${price} EGP`)}</strong>
          ${active ? `<span>${t('Active demo plan', 'باقة تجريبية نشطة')}</span>` : button(
            selected ? t('Activate demo plan', 'تفعيل الباقة التجريبية') : t('Select plan', 'اختر الباقة'),
            `${selected ? 'activate' : 'plan'}:${index}`)}</div></section>`;
    }).join('')}
    <p>${t('Illustrative prices. Demo activation runs locally and places no order.', 'الأسعار توضيحية. يتم التفعيل التجريبي محلياً دون إرسال طلب شراء.')}</p>`;
}

function renderBilling() {
  const { profile, service } = account;
  const details = card(`<h2>${t('Billing details', 'بيانات الفوترة')}</h2>
    <p><bdi>${esc(profile.name)}</bdi><br><bdi>${esc(profile.address)}</bdi></p>`);
  if (service.activePlan === null) {
    return `<h1>${t('Your bills', 'فواتيرك')}</h1>${details}${card(`<h2>${t('No invoices yet', 'لا توجد فواتير بعد')}</h2>
      <p>${t('Invoices appear here after you activate a demo plan.', 'تظهر الفواتير هنا بعد تفعيل باقة تجريبية.')}</p>`)} `;
  }
  const [en, ar, , , price] = plans[service.activePlan];
  return `<h1>${t('Your bills', 'فواتيرك')}</h1>${details}${errorSlot()}
    <section class="hero"><small>${t('Demo balance', 'الرصيد التجريبي')}</small>
      <div class="metric">${ltr(`${service.paid ? 0 : price} EGP`)}</div>
      ${button(service.paid ? t('Undo demo payment', 'التراجع عن الدفع التجريبي') : t('Simulate payment', 'محاكاة الدفع'), 'pay')}</section>
    ${card(`<h2>${t('Invoice history', 'سجل الفواتير')}</h2><div class="line"><span>${t(en, ar)} ·
      ${service.paid ? t('Demo paid', 'مدفوعة تجريبياً') : t('Demo unpaid', 'غير مدفوعة تجريبياً')}</span><strong>${ltr(`${price} EGP`)}</strong></div>
      <p>${t('No real money is collected.', 'لا يتم تحصيل أي أموال حقيقية.')}</p>`)} `;
}

function renderDiagnostics() {
  const { activePlan, scenario } = account.service;
  const options = Object.entries(scenarios).map(([id, labels]) =>
    `<option value="${id}" ${id === scenario ? 'selected' : ''}>${t(...labels.slice(0, 2))}</option>`).join('');
  const speed = plans[activePlan]?.[2] ?? 100;
  const result = { normal: Math.round(speed * 0.96), wifi: 18, outage: 0, upstream: Math.round(speed * 0.3) }[scenario];
  return `<section id="diagnostics" class="card" tabindex="-1"><h2>${t('Connection diagnostics', 'تشخيص الاتصال')}</h2>
    <p>${t('Simulated diagnostics for demonstration.', 'محاكاة لتشخيص الاتصال بغرض العرض.')}</p>
    <label>${t('Choose a demo scenario', 'اختر سيناريو تجريبياً')}<select id="scenario">${options}</select></label>
    <p><strong>${status()}</strong> · ${statusDetail()}</p>
    ${tested ? `<p>${t('Simulated download speed', 'سرعة التنزيل في المحاكاة')} · <strong>${ltr(`${result} Mbps`)}</strong></p>` : ''}
    ${button(t('Run demo speed test', 'اختبار سرعة تجريبي'), 'test')}</section>`;
}

function renderSupport() {
  const { profile, id, service } = account;
  const plan = plans[service.activePlan];
  return `<h1>${t('We’re here to help.', 'نحن هنا لمساعدتك.')}</h1>${card(`
    <h2>${t('Your account', 'حسابك')}</h2><p><bdi>${esc(profile.name)}</bdi> · ${ltr(id)} · ${ltr(profile.mobile)}<br>
      ${plan ? `${t(plan[0], plan[1])} · <bdi>${esc(profile.address)}</bdi>` : t('No active internet subscription', 'لا يوجد اشتراك إنترنت نشط')}</p>`)}
    ${errorSlot()}${renderDiagnostics()}
    ${card(`<h2>${t('Support chat · scripted demo', 'محادثة دعم تجريبية')}</h2>
      <div class="chat">${t('How can we help you today?', 'كيف نساعدك اليوم؟')}</div>
      ${chat.map(message => `<div class="chat mine"><bdi>${esc(message)}</bdi></div><div class="chat">${t(
        'You can run the demo diagnostics above or create a ticket below.', 'يمكنك تشغيل التشخيص التجريبي أعلاه أو إنشاء طلب أدناه.')}</div>`).join('')}
      <form id="chat">${input(t('Your message', 'رسالتك'), 'message', 'maxlength="500"')}<button>${t('Send', 'إرسال')}</button></form>`)}
    ${card(`<h2>${t('Report a problem', 'الإبلاغ عن مشكلة')}</h2><form id="ticket">
      <label>${t('Issue', 'المشكلة')}<select name="issue">${issues.map(([en, ar], i) => `<option value="${i}">${t(en, ar)}</option>`).join('')}</select></label>
      <label>${t('Describe the problem', 'صف المشكلة')}<textarea name="detail" required maxlength="1000"></textarea></label>
      <button>${t('Create demo ticket', 'إنشاء طلب تجريبي')}</button></form>`)}
    ${card(`<h2>${t('Your tickets', 'طلبات الدعم')}</h2>${service.tickets.map(ticket =>
      `<p><strong>${ltr(ticket.id)}</strong> · ${t(...issues[ticket.issue])}<br><bdi>${esc(ticket.detail)}</bdi></p>`).join('') ||
      `<p>${t('No tickets yet.', 'لا توجد طلبات بعد.')}</p>`}
      <p><small>${t('Tickets are stored in this browser for the demo.', 'تُحفظ الطلبات في هذا المتصفح لأغراض العرض.')}</small></p>`)} `;
}

const issues = [
  ['Slow internet', 'إنترنت بطيء'], ['No connection', 'لا يوجد اتصال'],
  ['Unstable connection', 'اتصال غير مستقر'], ['Billing issue', 'مشكلة في الفاتورة']
];

const areas = [
  ['New Cairo', 'القاهرة الجديدة'], ['Sheikh Zayed', 'الشيخ زايد'],
  ['6th of October', 'السادس من أكتوبر'], ['New Capital', 'العاصمة الإدارية'], ['Other', 'منطقة أخرى']
];

function renderCoverage() {
  return `<h1>${t('Bring Wasla to your home.', 'وصلة إلى منزلك.')}</h1>
    ${card(`<form id="coverage"><label>${t('Area', 'المنطقة')}<select name="area">${areas.map(([en, ar], index) =>
      `<option value="${index}">${t(en, ar)}</option>`).join('')}</select></label>
      ${input(t('Compound or building', 'المجمع أو المبنى'), 'compound', 'maxlength="200"')}
      <button>${t('Check coverage', 'تحقق من التغطية')}</button></form>
      ${coverage ? `<p><bdi>${esc(coverage.compound)}</bdi> · ${t(...areas[coverage.area])} · ${t('Coverage check simulated.', 'التحقق من التغطية محاكاة.')}</p>` : ''}`)}
    ${card(`<h2>${t('Installation process', 'خطوات التركيب')}</h2>
      <p>${t('Check coverage, confirm costs, schedule a technician and activate service.', 'تحقق من التغطية، ثم أكّد التكلفة وحدد موعد الفني وفعّل الخدمة.')}</p>`)} `;
}

function renderProfile() {
  const { profile, id } = account;
  const details = [
    [t('Customer number', 'رقم العميل'), id], [t('Full name', 'الاسم الكامل'), profile.name],
    [t('Date of birth', 'تاريخ الميلاد'), profile.birth], [t('Mobile number', 'رقم المحمول'), profile.mobile],
    [t('Email address', 'البريد الإلكتروني'), profile.email], [t('Residential address', 'عنوان السكن'), profile.address]
  ];
  return `<h1>${t('My profile', 'ملفي الشخصي')}</h1>${card(`<dl>${details.map(([label, value]) =>
    `<div><dt>${label}</dt><dd><bdi>${esc(value)}</bdi></dd></div>`).join('')}</dl>`)} `;
}

function renderSettings() {
  return `<h1>${t('Settings', 'الإعدادات')}</h1>${card(`<h2>${t('Account', 'الحساب')}</h2><div class="actions">
    ${button(t('Change demo password', 'تغيير كلمة المرور التجريبية'), 'go:password')}
    ${button(t('Log out', 'تسجيل الخروج'), 'logout', 'secondary')}
    ${button(t('Reset demo service and tickets', 'إعادة ضبط الخدمة والطلبات التجريبية'), 'reset', 'secondary')}</div>${errorSlot()}`)}
    ${card(`<h2>${t('Install Wasla', 'تثبيت وصلة')}</h2><p>${t(
      'Use Chrome or Edge’s install option. On iPhone, use Safari’s Add to Home Screen when hosted over HTTPS.',
      'استخدم خيار التثبيت في Chrome أو Edge. على iPhone استخدم الإضافة إلى الشاشة الرئيسية في Safari عند فتح الموقع عبر HTTPS.')}</p>
      ${button(t('Install app', 'تثبيت التطبيق'), 'install')}<p id="installmsg" role="status"></p>`)} `;
}

function renderPassword() {
  return `<h1>${t('Change demo password', 'تغيير كلمة المرور التجريبية')}</h1>${card(`<form id="password">
    ${input(t('Current demo password', 'كلمة المرور التجريبية الحالية'), 'current', 'type="password" autocomplete="current-password" maxlength="128"')}
    ${newPasswordFields()}${errorSlot()}<button>${t('Save password', 'حفظ كلمة المرور')}</button></form>`)}
    ${button(t('Back to settings', 'العودة إلى الإعدادات'), 'go:more', 'secondary')}`;
}

const publicPages = { welcome: renderWelcome, login: renderLogin, signup: renderSignup, pending: renderPending };
const accountPages = {
  home: renderHome, plans: renderPlans, billing: renderBilling, support: renderSupport,
  coverage: renderCoverage, profile: renderProfile, more: renderSettings, password: renderPassword
};

function render() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  $('language').textContent = t('العربية', 'English');
  $('language').lang = t('ar', 'en');
  $('nav').hidden = !account;
  $('nav').setAttribute('aria-label', t('Customer portal', 'بوابة العملاء'));
  $('nav').innerHTML = account ? nav.map(([id, en, ar]) => {
    const current = page === id || (id === 'more' && page === 'password');
    return `<button type="button" ${current ? 'class="active" aria-current="page"' : ''} data-action="go:${id}">${t(en, ar)}</button>`;
  }).join('') : '';
  $('main').classList.toggle('public', !account);
  $('main').innerHTML = `<p class="notice">${demoNotice()}</p>
    ${(account ? accountPages[page] : publicPages[page])()}
    <footer><bdi>Wasla ${VERSION}</bdi></footer>`;
}

function go(view) {
  if (!Object.hasOwn(account ? accountPages : publicPages, view)) return;
  page = view;
  render();
  window.scrollTo(0, 0);
  const heading = $('main').querySelector('h1');
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

function switchLanguage() {
  const form = $('main').querySelector('form');
  const oldFields = Array.from(form?.elements ?? []);
  lang = t('ar', 'en');
  try { write(LANGUAGE_KEY, lang); } catch { /* The toggle still works for this page load. */ }
  render();
  const translatedForm = form && $(form.id);
  for (const previous of oldFields) {
    if (!previous.name) continue;
    const field = translatedForm.elements.namedItem(previous.name);
    if (previous.type === 'file') field.files = previous.files;
    else field.value = previous.value;
  }
}

function normalizedMobile(value) {
  const digits = value.replace(/[٠-٩۰-۹]/g, digit =>
    String(digit.charCodeAt(0) - (digit <= '٩' ? 0x660 : 0x6f0))).replace(/[\s().-]/g, '');
  return digits.replace(/^(?:\+20|0020)(1\d{9})$/, '0$1');
}

function randomHex(length) {
  return Array.from(crypto.getRandomValues(new Uint8Array(length)), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function passwordVerifier(password, salt) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2', salt: encoder.encode(salt), iterations: 600000, hash: 'SHA-256'
  }, key, 256);
  return Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function newCredentials(password) {
  const salt = randomHex(16);
  return { salt, verifier: await passwordVerifier(password, salt) };
}

function enterAccount(next) {
  write(SESSION_KEY, next.profile.mobile);
  account = next;
  pending = null;
  go('home');
}

function updateAccount(update) {
  const key = accountKey(account.profile.mobile);
  const save = () => {
    const current = read(key);
    const next = update(current);
    write(key, next);
    account = next;
  };
  return navigator.locks ? navigator.locks.request(key, save) : save();
}

function updateService(update) {
  return updateAccount(current => ({ ...current, service: { ...current.service, ...update(current.service) } }));
}

async function approveApplication() {
  const key = accountKey(pending.profile.mobile);
  const create = () => {
    if (read(key)) {
      showError(t('An account already uses this mobile number.', 'يوجد حساب بهذا الرقم بالفعل.'));
      return;
    }
    const next = { ...pending, id: `WS-${randomHex(6).toUpperCase()}`, service: freshService() };
    write(key, next);
    go('login');
    $('login').elements.mobile.value = next.profile.mobile;
    pending = null;
    enterAccount(next);
  };
  if (navigator.locks) await navigator.locks.request(key, create);
  else create();
}

async function submitSignup(form) {
  const fields = form.elements;
  const profile = {
    name: fields.name.value.trim(), birth: fields.birth.value, mobile: normalizedMobile(fields.mobile.value),
    email: fields.email.value.trim(), address: fields.address.value.trim()
  };
  if (!/^01[0125]\d{8}$/.test(profile.mobile) && !/^\+[1-9]\d{7,14}$/.test(profile.mobile)) {
    return showError(t('Enter an Egyptian mobile number or use international format.', 'أدخل رقم محمول مصرياً أو استخدم الصيغة الدولية.'));
  }
  if (!profile.name || !profile.address || new Date(`${profile.birth}T00:00:00`) > new Date()) {
    return showError(t('Enter a name, address and date of birth in the past or today.', 'أدخل اسماً وعنواناً وتاريخ ميلاد لا يتجاوز اليوم.'));
  }
  if (read(accountKey(profile.mobile))) {
    return showError(t('An account already uses this mobile number.', 'يوجد حساب بهذا الرقم بالفعل.'));
  }
  if (fields.password.value !== fields.confirm.value) {
    return showError(t('The passwords must match.', 'يجب أن تتطابق كلمتا المرور.'));
  }
  for (const field of [fields.idFront, fields.idBack, fields.passport]) {
    const file = field.files[0];
    if (!file?.size || !/^(?:image\/|application\/pdf$)/.test(file.type)) {
      return showError(t('Select a sample image or PDF for each document.', 'اختر صورة أو ملف PDF نموذجياً لكل مستند.'));
    }
  }
  const credentials = await newCredentials(fields.password.value);
  form.reset();
  pending = { profile, credentials };
  go('pending');
}

async function submitLogin(form) {
  const fields = form.elements;
  const match = read(accountKey(normalizedMobile(fields.mobile.value)));
  if (!match || await passwordVerifier(fields.password.value, match.credentials.salt) !== match.credentials.verifier) {
    return showError(t('The mobile number or password is incorrect.', 'رقم المحمول أو كلمة المرور غير صحيحة.'));
  }
  enterAccount(match);
}

async function changePassword(form) {
  const fields = form.elements;
  if (fields.password.value !== fields.confirm.value) {
    return showError(t('The passwords must match.', 'يجب أن تتطابق كلمتا المرور.'));
  }
  const original = read(accountKey(account.profile.mobile)).credentials;
  if (await passwordVerifier(fields.current.value, original.salt) !== original.verifier) {
    return showError(t('The current demo password is incorrect.', 'كلمة المرور التجريبية الحالية غير صحيحة.'));
  }
  const credentials = await newCredentials(fields.password.value);
  await updateAccount(current => {
    if (current.credentials.verifier !== original.verifier) throw new Error('Password changed in another tab');
    return { ...current, credentials };
  });
  go('more');
  $('message').classList.remove('error');
  showError(t('Demo password updated.', 'تم تحديث كلمة المرور التجريبية.'));
}

function focusDiagnostics() {
  $('diagnostics').focus();
}

async function withUi(operation, control) {
  if (busy) return;
  busy = true;
  if (control) control.disabled = true;
  try {
    await operation();
  } catch (error) {
    console.warn('Wasla demo operation failed:', error.name);
    showError(crypto.subtle ? serviceError() : t('Open Wasla on localhost to use demo accounts.', 'افتح وصلة عبر localhost لاستخدام الحسابات التجريبية.'));
  } finally {
    busy = false;
    if (control) control.disabled = false;
  }
}

document.addEventListener('click', async event => {
  if (busy) return;
  if (event.target.id === 'language') return switchLanguage();
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const [action, value] = control.dataset.action.split(':');
  if (action === 'go') return go(value);
  if (action === 'cancel') {
    pending = null;
    return go('welcome');
  }
  if (action === 'approve' && pending) return withUi(approveApplication, control);
  if (!account) return;
  if (action === 'diagnostics') {
    go('support');
    return focusDiagnostics();
  }
  if (action === 'test') {
    tested = true;
    render();
    return focusDiagnostics();
  }
  if (action === 'install') {
    if (installPrompt) {
      const prompt = installPrompt;
      installPrompt = null;
      await prompt.prompt();
    } else $('installmsg').textContent = t('Use the browser menu to install, if available.', 'استخدم قائمة المتصفح للتثبيت إن كان متاحاً.');
    return;
  }
  await withUi(async () => {
    if (action === 'logout') {
      localStorage.removeItem(SESSION_KEY);
      account = null;
      tested = false;
      chat = [];
      coverage = '';
      return go('welcome');
    }
    if (action === 'plan') await updateService(() => ({ selectedPlan: Number(value) }));
    if (action === 'activate') {
      const index = Number(value);
      await updateService(service => service.selectedPlan === index ? {
        activePlan: index, selectedPlan: null, paid: false
      } : {});
      tested = false;
    }
    if (action === 'pay') await updateService(service => ({ paid: !service.paid }));
    if (action === 'reset') {
      if (!window.confirm(t('Reset your demo plan, bills and tickets?', 'هل تريد إعادة ضبط الباقة والفواتير والطلبات التجريبية؟'))) return;
      await updateService(freshService);
      tested = false;
      chat = [];
      coverage = '';
    }
    render();
  }, control);
});

document.addEventListener('change', event => {
  if (event.target.id !== 'scenario' || !account) return;
  withUi(async () => {
    const scenario = event.target.value;
    await updateService(() => ({ scenario }));
    tested = false;
    render();
    $('scenario').focus();
  }, event.target);
});

document.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.target;
  withUi(async () => {
    if (form.id === 'signup') return submitSignup(form);
    if (form.id === 'login') return submitLogin(form);
    if (form.id === 'password') return changePassword(form);
    if (!account) return;
    const fields = form.elements;
    if (form.id === 'chat') chat.push(fields.message.value.trim());
    if (form.id === 'ticket') await updateService(service => ({ tickets: [...service.tickets, {
      id: `WS-${1001 + service.tickets.length}`, issue: Number(fields.issue.value), detail: fields.detail.value.trim()
    }] }));
    if (form.id === 'coverage') coverage = { area: Number(fields.area.value), compound: fields.compound.value.trim() };
    render();
  }, event.submitter);
});

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
});
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(console.warn);
}
render();
