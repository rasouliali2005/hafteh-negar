// ترتیب آرایه checks: شنبه (0) تا جمعه (6)
const DAYS = ['ش','ی','د','س','چ','پ','ج'];
const NAMES = ['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];
const KEY = 'hafteh-negar';
const $ = id => document.getElementById(id);
const fa = n => n.toLocaleString('fa-IR');

// ---------- توابع خالص ----------
const count = checks => checks.filter(Boolean).length;
const completion = checks => Math.round(count(checks) / checks.length * 100);
// زنجیره: طولانی‌ترین رشته روزهای پشت‌سرهم تیک‌خورده در همین هفته
function streak(checks) {
  let run = 0, best = 0;
  for (const done of checks) {
    run = done ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}
const overall = habits => habits.length
  ? Math.round(habits.reduce((s, h) => s + count(h.checks), 0) / (habits.length * 7) * 100)
  : 0;
const todayIndex = () => (new Date().getDay() + 1) % 7;
function weekStart() {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - todayIndex());
  return d;
}

// ---------- state ----------
let state = { week: weekStart().getTime(), lastPercent: null, habits: [] };

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && Array.isArray(saved.habits)) state = saved;
  } catch (e) { /* ذخیره‌سازی در دسترس نیست */ }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
}
// با شروع هفته جدید، درصد هفته قبل نگه داشته و تیک‌ها پاک می‌شوند
function rollover() {
  const now = weekStart().getTime();
  if (state.week === now) return;
  const consecutive = Math.round((now - state.week) / 864e5) === 7;
  state.lastPercent = consecutive && state.habits.length ? overall(state.habits) : null;
  state.habits.forEach(h => h.checks = Array(7).fill(false));
  state.week = now;
}

// ---------- render ----------
const escapeHtml = s => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

function renderStats() {
  const { habits, lastPercent } = state;
  const t = todayIndex();
  const done = habits.reduce((s, h) => s + count(h.checks), 0);
  const today = habits.filter(h => h.checks[t]).length;
  const percent = overall(habits);
  const best = habits.reduce((b, h) => streak(h.checks) > streak(b.checks) ? h : b,
    { title: '', checks: [] });
  const diff = lastPercent === null ? '' :
    `<small> · ${diffText(percent - lastPercent)} نسبت به هفته قبل</small>`;

  $('stats').innerHTML = `
    <div class="stat week"><small>پیشرفت هفته</small><strong>${fa(percent)}٪</strong>
      <small>${fa(done)} از ${fa(habits.length * 7)} تیک</small>${diff}
      <div class="bar"><i style="width:${percent}%"></i></div></div>
    <div class="stat"><small>بهترین زنجیره</small><strong>${fa(streak(best.checks))}</strong>
      <small>${best.title ? 'روز پیاپی · ' + escapeHtml(best.title) : 'هنوز زنجیره‌ای نیست'}</small></div>
    <div class="stat today"><small>تیک‌های امروز</small><strong>${fa(today)} از ${fa(habits.length)}</strong>
      <small>${NAMES[t]} · ${fa(habits.length - today)} عادت مانده</small></div>`;
}
const diffText = d => d > 0 ? `${fa(d)}٪ بیشتر` : d < 0 ? `${fa(-d)}٪ کمتر` : 'بدون تغییر';

function habitRow(h) {
  const title = escapeHtml(h.title);
  const days = h.checks.map((on, i) => `
    <button type="button" class="day ${i === todayIndex() ? 'now' : ''}" data-id="${h.id}" data-day="${i}"
      aria-pressed="${on}" aria-label="${title}، ${NAMES[i]}"><span>${DAYS[i]}</span><i></i></button>`).join('');
  return `<li>
    <div class="row">
      <div><h2>${title}</h2><small>${fa(count(h.checks))} از ${fa(7)} روز این هفته</small></div>
      <b class="muted">${fa(completion(h.checks))}٪</b>
      <button type="button" class="del" data-id="${h.id}" aria-label="حذف ${title}">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>
      </button>
    </div>
    <div class="days">${days}</div>
  </li>`;
}

function render() {
  const start = weekStart(), end = new Date(start);
  end.setDate(end.getDate() + 6);
  const format = d => d.toLocaleDateString('fa-IR-u-ca-persian', { day: 'numeric', month: 'long' });
  $('range').textContent = `${format(start)} تا ${format(end)}`;
  renderStats();
  $('list').innerHTML = state.habits.map(habitRow).join('') ||
    '<li class="empty">هنوز عادتی ندارید. اولین عادت را از کادر بالا اضافه کنید.</li>';
  $('reset').disabled = !state.habits.length;
}

// هر تغییر: اول state، بعد ذخیره و رسم دوباره
function update(change) {
  rollover();
  change();
  save();
  render();
}

// ---------- events ----------
$('form').addEventListener('submit', e => {
  e.preventDefault();
  const title = $('title').value.trim();
  if (!title) {
    $('error').textContent = 'نام عادت را بنویسید.';
    $('title').focus();
    return;
  }
  update(() => state.habits.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    title,
    checks: Array(7).fill(false)
  }));
  $('error').textContent = '';
  $('title').value = '';
  $('title').focus();
});

$('list').addEventListener('click', e => {
  const button = e.target.closest('button');
  if (!button) return;
  const { id, day } = button.dataset;
  if (button.classList.contains('del')) {
    update(() => state.habits = state.habits.filter(h => h.id !== id));
    $('title').focus();
  } else {
    update(() => {
      const habit = state.habits.find(h => h.id === id);
      habit.checks[day] = !habit.checks[day];
    });
    // فوکوس بعد از رسم دوباره حفظ شود
    document.querySelector(`[data-id="${id}"][data-day="${day}"]`).focus();
  }
});

// تأیید دومرحله‌ای برای ریست
let armed;
function disarm() {
  clearTimeout(armed);
  armed = null;
  $('reset').textContent = '↻ ریست هفته';
}
$('reset').addEventListener('click', () => {
  if (!armed) {
    $('reset').textContent = 'برای پاک شدن تیک‌ها دوباره بزنید';
    armed = setTimeout(disarm, 3000);
    return;
  }
  disarm();
  update(() => state.habits.forEach(h => h.checks = Array(7).fill(false)));
});

load();
update(() => {});
