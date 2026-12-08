// Sample data and calculations shared by the mockups, following the rules in docs/spec.md.
// "Today" is fixed so the screenshots stay stable.
const TODAY = '2026-12-08';

const STAGES = [
  { key: 'new', name: 'New', color: '#06d6a0', ink: '#073b4c', probability: 10 },
  { key: 'qualified', name: 'Qualified', color: '#ffc145', ink: '#073b4c', probability: 25 },
  { key: 'proposal', name: 'Proposal', color: '#f78c6b', ink: '#073b4c', probability: 50 },
  { key: 'negotiation', name: 'Negotiation', color: '#118ab2', ink: '#ffffff', probability: 75 },
  { key: 'won', name: 'Won', color: '#073b4c', ink: '#ffffff', probability: 100 },
  { key: 'lost', name: 'Lost', color: '#9cb1b7', ink: '#073b4c', probability: 0 },
];
const OPEN_STAGES = STAGES.slice(0, 4);

// name, organization, stage, value, close date, probability set by hand, stage it was lost from
const DEALS = [
  ['Booking journey redesign', 'Slate & Pine Hotels', 'new', 28000, '2027-01-29'],
  ['Spring campaign plan', 'Orchard Retail', 'new', 18000, '2026-12-04'],
  ['Plant floor dashboard', 'Ironbridge Works', 'new', 36000, '2027-02-19'],
  ['Member app discovery', 'Lumen Credit Union', 'new', 14000, '2027-01-08'],
  ['Donor platform review', 'Foxglove Trust', 'new', 9500, '2027-01-15'],
  ['Parent portal audit', 'Meridian Schools', 'new', 7500, '2027-02-05'],
  ['Route planning study', 'Kestrel Freight', 'qualified', 42000, '2027-01-22'],
  ['Patient site refresh', 'Juniper Health', 'qualified', 31000, '2026-12-18'],
  ['Tariff explainer site', 'Brightwater Energy', 'qualified', 12500, '2026-12-01'],
  ['Onboarding redesign', 'Tideway Software', 'qualified', 38000, '2027-01-12'],
  ['Trade portal scoping', 'Castellan Foods', 'qualified', 24000, '2027-02-12'],
  ['CRM rollout', 'Ironbridge Works', 'proposal', 88000, '2027-01-19'],
  ['Warehouse process review', 'Kestrel Freight', 'proposal', 54000, '2026-12-22'],
  ['Intranet rebuild', 'Meridian Schools', 'proposal', 33000, '2026-11-27'],
  ['Loyalty scheme design', 'Orchard Retail', 'proposal', 47000, '2027-01-05', 40],
  ['Brand refresh', 'Harbor & Finch', 'proposal', 26000, '2026-12-15'],
  ['Data quality audit', 'Lumen Credit Union', 'proposal', 16500, '2026-12-30'],
  ['Ordering app build', 'Castellan Foods', 'negotiation', 96000, '2027-01-14'],
  ['Annual support retainer', 'Juniper Health', 'negotiation', 72000, '2026-12-17'],
  ['Analytics setup', 'Tideway Software', 'negotiation', 21000, '2026-12-03'],
  ['Billing system advice', 'Brightwater Energy', 'negotiation', 44000, '2026-12-23', 85],
  ['Guest email programme', 'Slate & Pine Hotels', 'negotiation', 19000, '2026-12-11'],
  ['Claims portal phase 1', 'Lumen Credit Union', 'won', 48000, '2026-12-02'],
  ['Packaging refresh', 'Castellan Foods', 'won', 33000, '2026-11-25'],
  ['Accessibility fixes', 'Lumen Credit Union', 'won', 27000, '2026-11-17'],
  ['Care pathway mapping', 'Juniper Health', 'won', 52000, '2026-11-06'],
  ['Support desk redesign', 'Tideway Software', 'won', 64000, '2026-10-19'],
  ['Menu photography', 'Slate & Pine Hotels', 'won', 28000, '2026-09-29'],
  ['ERP selection support', 'Ironbridge Works', 'won', 45000, '2026-09-08'],
  ['Fundraising site', 'Foxglove Trust', 'won', 19000, '2026-08-20'],
  ['Energy usage portal', 'Brightwater Energy', 'won', 38000, '2026-07-16'],
  ['Store locator rebuild', 'Orchard Retail', 'won', 31000, '2026-06-03'],
  ['Admissions campaign', 'Meridian Schools', 'won', 22000, '2026-05-12'],
  ['Online ordering study', 'Castellan Foods', 'won', 42000, '2026-04-15'],
  ['Fleet reporting', 'Kestrel Freight', 'won', 36000, '2026-03-26'],
  ['Staff app prototype', 'Juniper Health', 'won', 12000, '2026-03-04'],
  ['Pricing page tests', 'Tideway Software', 'won', 24000, '2026-02-17'],
  ['Website rebuild', 'Harbor & Finch', 'won', 18000, '2026-01-21'],
  ['Video series', 'Harbor & Finch', 'lost', 15000, '2026-11-30', null, 'proposal'],
  ['Procurement review', 'Ironbridge Works', 'lost', 58000, '2026-10-02', null, 'negotiation'],
  ['Student app', 'Meridian Schools', 'lost', 41000, '2026-09-11', null, 'qualified'],
  ['Rebrand pitch', 'Orchard Retail', 'lost', 65000, '2026-07-30', null, 'proposal'],
  ['Chat support trial', 'Brightwater Energy', 'lost', 11000, '2026-06-18', null, 'new'],
  ['Dispatch tool', 'Kestrel Freight', 'lost', 29000, '2026-05-07', null, 'qualified'],
  ['Event site', 'Foxglove Trust', 'lost', 8000, '2026-04-02', null, 'new'],
].map(([name, org, stage, value, close, probability, lostFrom]) => ({
  name, org, stage, value, close,
  probability: probability ?? STAGES.find((s) => s.key === stage).probability,
  reach: lostFrom ?? stage,
}));

// description, contact or deal, due date
const FOLLOW_UPS = [
  ['Send the revised quote', 'Brand refresh', '2026-12-01'],
  ['Call back about support hours', 'Priya Raman', '2026-12-03'],
  ['Chase the signed scope', 'Analytics setup', '2026-12-05'],
  ['Confirm Thursday workshop', 'Marcus Bell', '2026-12-08'],
  ['Share two case studies', 'CRM rollout', '2026-12-08'],
  ['Walk through the proposal', 'Warehouse process review', '2026-12-09'],
  ['Ask about budget sign-off', 'Elena Duarte', '2026-12-10'],
  ['Agree contract start date', 'Annual support retainer', '2026-12-11'],
  ['Send meeting notes', 'Tom Okafor', '2026-12-14'],
  ['Check legal comments', 'Ordering app build', '2026-12-16'],
  ['Book the January review', 'Hana Sato', '2026-12-21'],
];

// type, description, contact or deal, when
const ACTIVITIES = [
  ['Stage', 'Moved from Qualified to Proposal', 'Data quality audit', 'Dec 8'],
  ['Call', 'Priya wants the retainer to start in January', 'Annual support retainer', 'Dec 8'],
  ['Email', 'Sent the revised timeline', 'Warehouse process review', 'Dec 7'],
  ['Note', 'Budget approved for the first phase only', 'Marcus Bell', 'Dec 7'],
  ['Call', 'Left a voicemail about the scope', 'Analytics setup', 'Dec 4'],
  ['Stage', 'Moved from Negotiation to Won', 'Claims portal phase 1', 'Dec 2'],
  ['Email', 'Shared the discovery summary', 'Elena Duarte', 'Dec 2'],
  ['Stage', 'Moved from Proposal to Lost', 'Video series', 'Nov 30'],
  ['Call', 'Agreed to a second workshop', 'Hana Sato', 'Nov 27'],
  ['Stage', 'Moved from Proposal to Negotiation', 'Ordering app build', 'Nov 26'],
];

const sum = (list, pick) => list.reduce((total, item) => total + pick(item), 0);
const isOpen = (deal) => OPEN_STAGES.some((s) => s.key === deal.stage);
const isLate = (deal) => isOpen(deal) && deal.close < TODAY;
const expected = (deal) => Math.round((deal.value * deal.probability) / 100);
const totals = (list) => ({ count: list.length, value: sum(list, (d) => d.value), expected: sum(list, expected) });
const inStage = (key) => DEALS.filter((d) => d.stage === key);
const OPEN = totals(DEALS.filter(isOpen));

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WON_BY_MONTH = MONTHS.map((label, i) => {
  const month = `2026-${String(i + 1).padStart(2, '0')}`;
  return { label, ...totals(inStage('won').filter((d) => d.close.startsWith(month))) };
});

const FUNNEL = STAGES.slice(0, 5).map((stage, i) => ({
  ...stage,
  value: sum(DEALS.filter((d) => STAGES.findIndex((s) => s.key === d.reach) >= i), (d) => d.value),
}));

const money = (n) => `$${n.toLocaleString('en-US')}`;
const shortMoney = (n) => (n === 0 ? '$0' : n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1000)}K`);
const day = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
