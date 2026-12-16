// Shared sample data and helpers for the mockups. Figures follow docs/spec.md:
// expected revenue = value x probability, the funnel counts Won deals plus open
// deals at each stage or later, and "today" is Dec 16, 2026.
(function () {
  const D = (window.ACC = {});
  D.today = 'Wednesday, Dec 16, 2026';

  D.stages = [
    { key: 'New', prob: 10, open: true, fill: '#06D6A0', ink: '#073B4C' },
    { key: 'Qualified', prob: 25, open: true, fill: '#FFC145', ink: '#073B4C' },
    { key: 'Proposal', prob: 50, open: true, fill: '#F78C6B', ink: '#073B4C' },
    { key: 'Negotiation', prob: 75, open: true, fill: '#118AB2', ink: '#FFFFFF' },
    { key: 'Won', prob: 100, open: false, fill: '#073B4C', ink: '#FFFFFF' },
    { key: 'Lost', prob: 0, open: false, fill: 'rgba(7,59,76,0.15)', ink: '#073B4C' },
  ];

  // [name, organization, main contact, value, close date, late]
  const raw = {
    New: [
      ['Northwind fleet tracking', 'Northwind Logistics', 'Marcus Bell', 18000, 'Jan 30, 2027'],
      ['Saltbox POS rollout', 'Saltbox Foods', 'Hannah Lee', 9500, 'Feb 12, 2027'],
      ['Oakline site sensors', 'Oakline Construction', 'Tom Okafor', 24000, 'Mar 3, 2027'],
    ],
    Qualified: [
      ['Juniper loyalty app', 'Juniper Retail', 'Elena Ruiz', 32000, 'Jan 22, 2027'],
      ['Calder patient portal', 'Calder Health', 'Priya Shah', 45000, 'Feb 19, 2027'],
      ['Meridian CRM migration', 'Meridian Advisory', 'James Carter', 14000, 'Dec 9, 2026', true],
    ],
    Proposal: [
      ['Bluepeak annual license', 'Bluepeak Software', 'Sofia Marin', 60000, 'Jan 15, 2027'],
      ['Ferro line monitoring', 'Ferro Manufacturing', 'Daniel Price', 38000, 'Dec 11, 2026', true],
      ['Northwind warehouse system', 'Northwind Logistics', 'Marcus Bell', 27500, 'Jan 8, 2027'],
    ],
    Negotiation: [
      ['Calder records upgrade', 'Calder Health', 'Priya Shah', 72000, 'Dec 23, 2026'],
      ['Juniper store analytics', 'Juniper Retail', 'Elena Ruiz', 41000, 'Dec 5, 2026', true],
    ],
    Won: [
      ['Bluepeak support plan', 'Bluepeak Software', 'Sofia Marin', 28000, 'Dec 2, 2026'],
      ['Ferro ERP connector', 'Ferro Manufacturing', 'Daniel Price', 46000, 'Nov 18, 2026'],
      ['Oakline project tracker', 'Oakline Construction', 'Tom Okafor', 35500, 'Oct 27, 2026'],
      ['Calder telehealth add-on', 'Calder Health', 'Priya Shah', 24500, 'Sep 9, 2026'],
      ['Juniper online store refresh', 'Juniper Retail', 'Elena Ruiz', 35000, 'Aug 26, 2026'],
      ['Northwind route planner', 'Northwind Logistics', 'Marcus Bell', 47000, 'Aug 4, 2026'],
      ['Bluepeak data platform', 'Bluepeak Software', 'Sofia Marin', 55000, 'Jun 10, 2026'],
      ['Saltbox catering portal', 'Saltbox Foods', 'Hannah Lee', 19000, 'May 20, 2026'],
      ['Calder staff scheduling', 'Calder Health', 'Priya Shah', 38500, 'Apr 15, 2026'],
      ['Meridian reporting suite', 'Meridian Advisory', 'James Carter', 38000, 'Mar 27, 2026'],
      ['Ferro safety audit', 'Ferro Manufacturing', 'Daniel Price', 26500, 'Mar 6, 2026'],
      ['Saltbox menu boards', 'Saltbox Foods', 'Hannah Lee', 31000, 'Jan 21, 2026'],
    ],
    Lost: [
      ['Saltbox delivery app', 'Saltbox Foods', 'Hannah Lee', 22000, 'Nov 4, 2026'],
      ['Meridian data audit', 'Meridian Advisory', 'James Carter', 12000, 'Sep 19, 2026'],
      ['Juniper kiosk pilot', 'Juniper Retail', 'Elena Ruiz', 16500, 'Aug 7, 2026'],
    ],
  };

  D.deals = [];
  D.stages.forEach((st) =>
    raw[st.key].forEach((d, i) =>
      D.deals.push({ stage: st.key, name: d[0], org: d[1], contact: d[2], value: d[3], close: d[4], late: !!d[5], prob: st.prob, pos: i })
    )
  );

  D.money = (n) => '$' + Math.round(n).toLocaleString('en-US');
  D.short = (n) => (n >= 1000 ? '$' + (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : '$' + n);
  D.stage = (k) => D.stages.find((s) => s.key === k);
  D.sum = (arr, f) => arr.reduce((a, d) => a + f(d), 0);
  D.exp = (d) => (d.value * d.prob) / 100;
  D.inStage = (k) => D.deals.filter((d) => d.stage === k).sort((a, b) => a.pos - b.pos);
  D.colTotals = (k) => {
    const ds = D.inStage(k);
    return { n: ds.length, value: D.sum(ds, (d) => d.value), exp: D.sum(ds, D.exp) };
  };
  D.totals = () => {
    const open = D.deals.filter((d) => D.stage(d.stage).open);
    const won = D.inStage('Won');
    return {
      open: { n: open.length, value: D.sum(open, (d) => d.value), exp: D.sum(open, D.exp) },
      won: { n: won.length, value: D.sum(won, (d) => d.value) },
    };
  };
  D.funnel = () => {
    const order = ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won'];
    return order.map((k, i) => {
      const ds = D.deals.filter((d) => order.slice(i).includes(d.stage));
      return { stage: k, value: D.sum(ds, (d) => d.value), n: ds.length };
    });
  };

  // Won deals by close month, Jan to Dec 2026 (matches the Won list above).
  D.months = [
    ['Jan', 31000, 1], ['Feb', 0, 0], ['Mar', 64500, 2], ['Apr', 38500, 1],
    ['May', 19000, 1], ['Jun', 55000, 1], ['Jul', 0, 0], ['Aug', 82000, 2],
    ['Sep', 24500, 1], ['Oct', 35500, 1], ['Nov', 46000, 1], ['Dec', 28000, 1],
  ].map(([m, rev, n]) => ({ m, rev, n }));

  D.followups = [
    { date: 'Dec 12', overdue: true, text: 'Send the revised quote', record: 'Ferro line monitoring' },
    { date: 'Dec 14', overdue: true, text: 'Call about budget sign-off', record: 'Juniper store analytics' },
    { date: 'Dec 17', text: 'Email the contract draft', record: 'Calder records upgrade' },
    { date: 'Dec 18', text: 'Follow-up call after the demo', record: 'Bluepeak annual license' },
    { date: 'Dec 21', text: 'Check in after the trial', record: 'Juniper loyalty app' },
    { date: 'Dec 22', text: 'Send the case study', record: 'Oakline site sensors' },
  ];

  D.recent = [
    { type: 'stage', label: 'Stage change', text: 'Moved from Proposal to Negotiation', record: 'Calder records upgrade', when: 'Today, 10:42 AM' },
    { type: 'call', label: 'Call', text: 'Agreed scope for phase one. Contract draft to follow.', record: 'Priya Shah', when: 'Today, 9:15 AM' },
    { type: 'email', label: 'Email', text: 'Sent pricing for the three-year option.', record: 'Bluepeak annual license', when: 'Dec 15, 4:20 PM' },
    { type: 'note', label: 'Note', text: 'Budget review moved to January.', record: 'Meridian CRM migration', when: 'Dec 15, 11:05 AM' },
    { type: 'stage', label: 'Stage change', text: 'Moved from Qualified to Proposal', record: 'Northwind warehouse system', when: 'Dec 14, 3:30 PM' },
    { type: 'call', label: 'Call', text: 'Intro call. Wants a demo next week.', record: 'Tom Okafor', when: 'Dec 14, 10:00 AM' },
  ];

  const paths = {
    dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    org: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    deal: '<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8M12 18V6"/>',
    pipeline: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 7v7M12 7v4M16 7v9"/>',
    note: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
    call: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
    email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
    stage: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  };
  D.icon = (n, s = 18) =>
    `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[n]}</svg>`;

  D.nav = [['Dashboard', 'dashboard'], ['Organizations', 'org'], ['Contacts', 'users'], ['Deals', 'deal'], ['Pipeline', 'pipeline']];
  D.sidebar = (active) =>
    `<aside class="side"><div class="brand"><div class="mark">A</div><div><div class="word">Accountable</div><div class="tag">Your sales, in one place.</div></div></div>` +
    `<nav>${D.nav.map(([l, i]) => `<a class="${l === active ? 'on' : ''}">${D.icon(i)}<span>${l}</span></a>`).join('')}</nav></aside>`;

  // Line chart of revenue won by month.
  D.lineChart = ({ w = 600, h = 240, color = '#06D6A0', area = 0, grid = 'rgba(7,59,76,0.08)', dots = '#fff' } = {}) => {
    const pl = 52, pr = 12, pt = 14, pb = 28, iw = w - pl - pr, ih = h - pt - pb, max = 100000;
    const x = (i) => pl + (i * iw) / 11, y = (v) => pt + ih - (v / max) * ih;
    let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" class="chart" role="img" aria-label="Revenue won by month">`;
    for (let t = 0; t <= max; t += 25000)
      s += `<line x1="${pl}" x2="${w - pr}" y1="${y(t)}" y2="${y(t)}" stroke="${grid}"/><text x="${pl - 10}" y="${y(t) + 4}" text-anchor="end" class="ax">${t ? '$' + t / 1000 + 'k' : '$0'}</text>`;
    const pts = D.months.map((m, i) => [x(i), y(m.rev)]);
    if (area) s += `<path d="M${pts.map((p) => p.join(',')).join('L')}L${x(11)},${y(0)}L${x(0)},${y(0)}Z" fill="${color}" opacity="${area}"/>`;
    s += `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
    pts.forEach((p) => (s += `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${dots}" stroke="${color}" stroke-width="2.5"/>`));
    D.months.forEach((m, i) => (s += `<text x="${x(i)}" y="${h - 6}" text-anchor="middle" class="ax">${m.m}</text>`));
    return s + '</svg>';
  };

  // Bar chart of deals won by month.
  D.barChart = ({ w = 420, h = 240, color = '#118AB2', grid = 'rgba(7,59,76,0.08)', labels = true } = {}) => {
    const pl = 28, pr = 6, pt = 18, pb = 28, iw = w - pl - pr, ih = h - pt - pb, max = 3;
    const y = (v) => pt + ih - (v / max) * ih, slot = iw / 12, bw = slot * 0.56, r = 5;
    let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" class="chart" role="img" aria-label="Deals won by month">`;
    for (let t = 0; t <= max; t++)
      s += `<line x1="${pl}" x2="${w - pr}" y1="${y(t)}" y2="${y(t)}" stroke="${grid}"/><text x="${pl - 10}" y="${y(t) + 4}" text-anchor="end" class="ax">${t}</text>`;
    D.months.forEach((m, i) => {
      const cx = pl + (i + 0.5) * slot, x0 = cx - bw / 2, top = y(m.n), base = y(0);
      if (m.n) {
        s += `<path d="M${x0},${base}V${top + r}a${r},${r} 0 0 1 ${r},-${r}h${bw - 2 * r}a${r},${r} 0 0 1 ${r},${r}V${base}Z" fill="${color}"/>`;
        if (labels) s += `<text x="${cx}" y="${top - 6}" text-anchor="middle" class="ax val">${m.n}</text>`;
      }
      s += `<text x="${cx}" y="${h - 6}" text-anchor="middle" class="ax">${m.m}</text>`;
    });
    return s + '</svg>';
  };
})();
