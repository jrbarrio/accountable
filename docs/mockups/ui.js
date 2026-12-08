// Markup and SVG charts shared by the mockups. The app itself will use Recharts.
const $ = (selector) => document.querySelector(selector);

function nav(variant, current) {
  const links = [
    ['Dashboard', `${variant}-dashboard.html`],
    ['Organizations', '#'],
    ['Contacts', '#'],
    ['Deals', '#'],
    ['Pipeline', `${variant}-pipeline.html`],
  ];
  $('header.top').innerHTML = `<span class="brand">Accountable</span><nav>${links
    .map(([name, href]) => `<a href="${href}"${name === current ? ' aria-current="page"' : ''}>${name}</a>`)
    .join('')}</nav>`;
}

const FOLLOW_UP_GROUPS = [
  { title: 'Overdue', badge: 'alert', items: FOLLOW_UPS.filter((f) => f[2] < TODAY) },
  { title: 'Today', badge: 'today', items: FOLLOW_UPS.filter((f) => f[2] === TODAY) },
  { title: 'Upcoming', badge: 'plain', items: FOLLOW_UPS.filter((f) => f[2] > TODAY) },
];

const summary = () =>
  `${FOLLOW_UP_GROUPS[0].items.length} follow-ups are overdue and ${FOLLOW_UP_GROUPS[1].items.length} are due today.`;

const followUpRows = (items) =>
  `<ul class="rows">${items
    .map(
      ([text, record, due]) => `<li><input type="checkbox" aria-label="Done: ${text}">
        <div>${text}<a href="#">${record}</a></div>
        <time class="${due < TODAY ? 'overdue' : ''}">${day(due)}</time></li>`,
    )
    .join('')}</ul>`;

const followUpGroup = ({ title, badge, items }) =>
  `<div class="group"><h3><span class="badge ${badge}">${title}</span><span class="num muted">${items.length}</span></h3>${followUpRows(items)}</div>`;

const activityRows = () =>
  ACTIVITIES.map(
    ([type, text, record, when]) =>
      `<li><span class="type">${type}</span><div>${text}<a href="#">${record}</a></div><time>${when}</time></li>`,
  ).join('');

function figures() {
  const month = WON_BY_MONTH[11];
  const year = totals(inStage('won'));
  return [
    ['Open pipeline', money(OPEN.value), `${OPEN.count} deals`],
    ['Expected revenue', money(OPEN.expected), 'From open deals'],
    ['Won this month', money(month.value), `${month.count} deal`],
    ['Won, 12 months', money(year.value), `${year.count} deals`],
  ];
}

const figureBlocks = () =>
  figures()
    .map(([label, value, note]) => `<div class="figure"><span>${label}</span><b class="num">${value}</b><small class="muted">${note}</small></div>`)
    .join('');

const stageTable = () =>
  `<table><tr><th>Stage</th><th class="r">Deals</th><th class="r">Value</th><th class="r">Expected</th></tr>${OPEN_STAGES.map((s) => {
    const t = totals(inStage(s.key));
    return `<tr><td><span class="dot" style="background:${s.color}"></span>&nbsp; ${s.name}</td><td class="r num">${t.count}</td><td class="r num">${money(t.value)}</td><td class="r num">${money(t.expected)}</td></tr>`;
  }).join('')}</table>`;

const stageBar = (inner = () => '') =>
  `<div class="stagebar">${OPEN_STAGES.map((s) => {
    const t = totals(inStage(s.key));
    return `<div style="flex:${t.value} 1 0;background:${s.color};color:${s.ink}" title="${s.name}: ${money(t.value)}">${inner(s, t)}</div>`;
  }).join('')}</div>`;

function lineChart(el, { height = 240, area = false } = {}) {
  const width = el.clientWidth;
  const pad = { left: 48, right: 32, top: 24, bottom: 40 };
  const step = 30000;
  const max = Math.ceil(Math.max(...WON_BY_MONTH.map((m) => m.value)) / step) * step;
  const x = (i) => pad.left + 12 + (i * (width - pad.left - pad.right - 12)) / 11;
  const y = (v) => pad.top + (1 - v / max) * (height - pad.top - pad.bottom);
  const points = WON_BY_MONTH.map((m, i) => `${x(i)},${y(m.value)}`);
  const peak = WON_BY_MONTH.reduce((best, m, i) => (m.value > WON_BY_MONTH[best].value ? i : best), 0);

  let svg = `<svg width="${width}" height="${height}" role="img" aria-label="Revenue won by month">`;
  for (let v = 0; v <= max; v += step) {
    svg += `<line x1="${pad.left}" x2="${width - pad.right}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)"/>
      <text x="${pad.left - 8}" y="${y(v) + 4}" text-anchor="end">${shortMoney(v)}</text>`;
  }
  if (area) svg += `<polygon points="${x(0)},${y(0)} ${points.join(' ')} ${x(11)},${y(0)}" fill="#118ab2" opacity="0.1"/>`;
  svg += `<polyline points="${points.slice(0, 11).join(' ')}" fill="none" stroke="var(--cerulean)" stroke-width="2"/>
    <polyline points="${points.slice(10).join(' ')}" fill="none" stroke="var(--cerulean)" stroke-width="2" stroke-dasharray="4 4"/>`;
  WON_BY_MONTH.forEach((m, i) => {
    svg += `<circle cx="${x(i)}" cy="${y(m.value)}" r="4" fill="var(--cerulean)" stroke="#fff" stroke-width="2"><title>${m.label}: ${money(m.value)}</title></circle>
      <text x="${x(i)}" y="${height - 20}" text-anchor="middle">${m.label}</text>`;
    if (i === peak || i === 11) svg += `<text class="value" x="${x(i)}" y="${y(m.value) + (i === 11 && m.value < WON_BY_MONTH[10].value ? 22 : -12)}" text-anchor="middle">${shortMoney(m.value)}</text>`;
  });
  el.innerHTML = `${svg}<text x="${x(11)}" y="${height - 4}" text-anchor="middle">to date</text></svg>`;
}

function barChart(el, { height = 240 } = {}) {
  const width = el.clientWidth;
  const base = height - 40;
  const max = Math.max(...WON_BY_MONTH.map((m) => m.count));
  const slot = width / 12;
  const bar = Math.min(28, slot - 8);

  let svg = `<svg width="${width}" height="${height}" role="img" aria-label="Deals won by month">
    <line x1="0" x2="${width}" y1="${base}" y2="${base}" stroke="var(--grid)"/>`;
  WON_BY_MONTH.forEach((m, i) => {
    const left = i * slot + (slot - bar) / 2;
    const h = (m.count / max) * (base - 28);
    const top = base - h;
    svg += `<path d="M${left},${base} V${top + 4} q0,-4 4,-4 H${left + bar - 4} q4,0 4,4 V${base} Z" fill="var(--sea)"><title>${m.label}: ${m.count}</title></path>
      <text class="value" x="${left + bar / 2}" y="${top - 8}" text-anchor="middle">${m.count}</text>
      <text x="${left + bar / 2}" y="${height - 20}" text-anchor="middle">${m.label}</text>`;
  });
  el.innerHTML = `${svg}<text x="${Math.min(11 * slot + slot / 2, width - 26)}" y="${height - 4}" text-anchor="middle">to date</text></svg>`;
}

const share = (stage) => `${Math.round((stage.value / FUNNEL[0].value) * 100)}%`;

const funnelRows = () =>
  FUNNEL.map(
    (s) => `<div class="f-row"><span>${s.name}</span>
      <div class="f-track"><div class="f-bar" style="width:${share(s)};background:${s.color}"></div></div>
      <span class="num">${money(s.value)}</span><span class="num muted">${share(s)}</span></div>`,
  ).join('');

// Draw once the web fonts are in, so chart labels are measured correctly.
const ready = (draw) => document.fonts.ready.then(draw);
