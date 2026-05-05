// =====================================================
// THE JEWISH CENTER — Shared JS (Enhanced)
// =====================================================

// ── Active nav link ──────────────────────────────────
(function () {
  const current = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.nav-link').forEach(link => {
    const href = link.getAttribute('href');
    link.classList.toggle('active', href === current || (current === '' && href === 'index.html'));
  });
})();

// ── Sticky nav scroll ────────────────────────────────
window.addEventListener('scroll', () => {
  const nav = document.getElementById('navbar');
  if (nav) nav.classList.toggle('scrolled', window.scrollY > 10);
});

// ── Hamburger menu ───────────────────────────────────
const hamburger = document.getElementById('hamburger');
const navLinks  = document.getElementById('navLinks');
if (hamburger && navLinks) {
  hamburger.addEventListener('click', () => {
    navLinks.classList.toggle('open');
    hamburger.classList.toggle('open');
  });
  // close on outside click
  document.addEventListener('click', e => {
    if (!hamburger.contains(e.target) && !navLinks.contains(e.target)) {
      navLinks.classList.remove('open');
      hamburger.classList.remove('open');
    }
  });
}

// ── Hebcal helper — Hollywood, FL ────────────────────
// ZIP 33312, lat 26.0112, lng -80.1495
const HEBCAL_BASE = 'https://www.hebcal.com/shabbat?cfg=json&latitude=26.0112&longitude=-80.1495&tzid=America/New_York&m=50&b=18&M=on';
const HEBCAL_HOLIDAY_BASE = 'https://www.hebcal.com/hebcal?v=1&cfg=json&geo=zip&zip=33312&tzid=America/New_York&maj=on&min=on&nx=on&mf=on&ss=on&mod=on&c=on&m=50&b=18&M=on&s=on';

function fmtTime(d) {
  return d ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }) : '—';
}
function fmtDate(d) {
  return d ? d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : '—';
}

// ── Shabbat times ────────────────────────────────────
async function fetchShabbosTime() {
  const now = new Date();
  const url = `${HEBCAL_BASE}&year=${now.getFullYear()}&month=${now.getMonth() + 1}`;
  try {
    const res  = await fetch(url);
    const data = await res.json();
    const today = new Date(); today.setHours(0, 0, 0, 0);

    let candleTime = null, havdTime = null;
    for (const item of (data.items || [])) {
      const d = new Date(item.date);
      if (d < today) continue;
      if (!candleTime && item.category === 'candles')   candleTime = d;
      if (!havdTime  && item.category === 'havdalah')   havdTime   = d;
      if (candleTime && havdTime) break;
    }

    document.querySelectorAll('#candle-time').forEach(el => el.textContent = fmtTime(candleTime));
    const havdEl = document.querySelector('#havdalah-time');
    if (havdEl) havdEl.textContent = fmtTime(havdTime);

    // parasha name
    const parashaItem = (data.items || []).find(i => i.category === 'parashat');
    document.querySelectorAll('.parasha-name').forEach(el => {
      el.textContent = parashaItem ? parashaItem.title : '';
    });

    // candle date label
    if (candleTime) {
      document.querySelectorAll('.candle-date').forEach(el => {
        el.textContent = fmtDate(candleTime);
      });
    }
  } catch (e) {
    document.querySelectorAll('#candle-time').forEach(el => el.textContent = 'See schedule');
    const havdEl = document.querySelector('#havdalah-time');
    if (havdEl) havdEl.textContent = 'See schedule';
  }
}
fetchShabbosTime();

// ── Jewish Holidays ──────────────────────────────────
async function fetchHolidays(year) {
  const url = `${HEBCAL_HOLIDAY_BASE}&year=${year || new Date().getFullYear()}`;
  try {
    const res  = await fetch(url);
    const data = await res.json();
    return (data.items || []).filter(i =>
      ['holiday', 'candles', 'havdalah'].includes(i.category) && !i.title.toLowerCase().includes('shabbat')
    );
  } catch (e) {
    return [];
  }
}

// ── Render upcoming holidays ─────────────────────────
async function renderUpcomingHolidays(containerId, limit = 6) {
  const wrap = document.getElementById(containerId);
  if (!wrap) return;
  wrap.innerHTML = '<p style="color:var(--text-muted);font-size:.9rem">Loading holidays…</p>';

  const now      = new Date(); now.setHours(0,0,0,0);
  let holidays   = await fetchHolidays(now.getFullYear());
  // if near year end, also fetch next year
  if (now.getMonth() >= 9) {
    const next = await fetchHolidays(now.getFullYear() + 1);
    holidays = holidays.concat(next);
  }

  const upcoming = holidays
    .filter(h => h.category === 'holiday' && new Date(h.date) >= now)
    .slice(0, limit);

  if (!upcoming.length) { wrap.innerHTML = '<p style="color:var(--text-muted)">No upcoming holidays found.</p>'; return; }

  wrap.innerHTML = upcoming.map(h => {
    const d   = new Date(h.date);
    const mon = d.toLocaleDateString('en-US', { month: 'short' });
    const day = d.getDate();
    return `
      <div class="holiday-item">
        <div class="holiday-date-badge">
          <span class="holiday-mon">${mon}</span>
          <span class="holiday-day">${day}</span>
        </div>
        <div class="holiday-info">
          <strong class="holiday-name">${h.title}</strong>
          <span class="holiday-heb">${h.hebrew || ''}</span>
          ${h.link ? `<a href="${h.link}" target="_blank" class="holiday-learn">Learn more →</a>` : ''}
        </div>
      </div>`;
  }).join('');
}

// ── Mini calendar (events page) ──────────────────────
let calYear, calMonth;
function buildCalendar(year, month) {
  const wrap = document.getElementById('mini-cal');
  if (!wrap) return;
  const monthNames  = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const dayHeaders  = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const first  = new Date(year, month, 1).getDay();
  const days   = new Date(year, month + 1, 0).getDate();
  const today  = new Date();
  const eventDays = []; // populated from Google Calendar or manual list

  let html = `
    <div class="cal-header">
      <h3>${monthNames[month]} ${year}</h3>
      <div class="cal-nav">
        <button onclick="changeMonth(-1)">←</button>
        <button onclick="changeMonth(1)">→</button>
      </div>
    </div>
    <div class="cal-grid">
      ${dayHeaders.map(d => `<div class="cal-day-header">${d}</div>`).join('')}
      ${Array.from({ length: first }, () => `<div class="cal-day empty"></div>`).join('')}`;

  for (let d = 1; d <= days; d++) {
    const isToday = d === today.getDate() && month === today.getMonth() && year === today.getFullYear();
    const hasEv   = eventDays.includes(d);
    let cls = 'cal-day' + (isToday ? ' today' : hasEv ? ' has-event' : '');
    html += `<div class="${cls}">${d}${(hasEv || isToday) ? '<span class="cal-dot"></span>' : ''}</div>`;
  }
  html += `</div>`;
  wrap.innerHTML = html;
}
function initCalendar() {
  const now = new Date();
  calYear = now.getFullYear(); calMonth = now.getMonth();
  buildCalendar(calYear, calMonth);
}
window.changeMonth = function (dir) {
  calMonth += dir;
  if (calMonth > 11) { calMonth = 0; calYear++; }
  if (calMonth < 0)  { calMonth = 11; calYear--; }
  buildCalendar(calYear, calMonth);
};
initCalendar();

// ── Events filter ────────────────────────────────────
document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const filter = btn.dataset.filter;
    document.querySelectorAll('.event-card').forEach(card => {
      card.style.display = (filter === 'all' || card.dataset.category === filter) ? '' : 'none';
    });
  });
});

// ── Donate amount selection ──────────────────────────
document.querySelectorAll('.amount-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.amount-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    const custom = document.getElementById('custom-amount');
    if (custom) custom.value = '';
  });
});
document.querySelectorAll('.donate-option').forEach(opt => {
  opt.addEventListener('click', () => {
    document.querySelectorAll('.donate-option').forEach(o => o.classList.remove('selected'));
    opt.classList.add('selected');
  });
});

// ── Admin auth helper ────────────────────────────────
window.checkAdminAuth = function () {
  return sessionStorage.getItem('tjc_admin') === 'true';
};
window.adminLogout = function () {
  sessionStorage.removeItem('tjc_admin');
  window.location.href = 'admin.html';
};

// ── Lightbox (media page) ────────────────────────────
function initLightbox() {
  const items = document.querySelectorAll('.media-item');
  if (!items.length) return;
  const lb = document.createElement('div');
  lb.id = 'lightbox';
  lb.innerHTML = `<div class="lb-backdrop"></div><button class="lb-close">✕</button><img class="lb-img" src="" alt="">`;
  document.body.appendChild(lb);

  const img = lb.querySelector('.lb-img');
  const close = () => { lb.classList.remove('open'); document.body.style.overflow = ''; };
  lb.querySelector('.lb-backdrop').addEventListener('click', close);
  lb.querySelector('.lb-close').addEventListener('click', close);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

  items.forEach(item => {
    item.addEventListener('click', () => {
      const src = item.querySelector('img')?.src;
      if (!src) return;
      img.src = src;
      lb.classList.add('open');
      document.body.style.overflow = 'hidden';
    });
  });
}
initLightbox();

// ── Render upcoming holidays on page load ────────────
renderUpcomingHolidays('holiday-list');
renderUpcomingHolidays('holiday-list-sidebar', 4);
