(() => {
  const FLOW = ['NEW', 'CONTACTED', 'INTERESTED', 'QUALIFIED', 'PROPOSAL_SENT', 'NEGOTIATION'];
  const ALL_STATUSES = [...FLOW, 'CONVERTED', 'LOST'];

  const DEFAULT_CARDS = {
    'biz-services': [
      ['SEO & Growth Marketing', 'Organic search, technical audits, and performance campaigns.', 'MARKETING'],
      ['Web & App Development', 'Full-stack NestJS, React, and enterprise cloud platforms.', 'DEVELOPMENT'],
      ['Video Production & Editing', 'Brand films, social reels, and post-production suites.', 'EDITING'],
      ['Accounts & Retainer Ops', 'Invoicing, GST compliance, and recurring client billing.', 'FINANCE'],
    ],
    'biz-targets': [
      ['Monthly Client Target', '10 New Enterprise Accounts / Month', 'Q4 GOAL'],
      ['Pipeline Conversion Benchmark', '25%+ Lead-to-Client Conversion', 'SALES SLA'],
      ['First Response SLA', '< 2 Hours for Inbound Leads', 'OPERATIONS'],
    ],
    'biz-org': [
      ['Organization', 'Agenvy (PostgreSQL Multi-Tenant Ready)', 'ORG'],
      ['Authentication', 'JWT (15m Access) + Rotating Refresh Sessions (7d)', 'SECURITY'],
      ['Database Engine', 'PostgreSQL 16 + Prisma ORM', 'INFRASTRUCTURE'],
    ],
    'port-cases': [
      ['D2C Growth & SEO Scale', 'Scaled organic traffic 3.4x in 6 months for retail brand.', 'SEO'],
      ['Enterprise Web Platform', 'Delivered high-availability NestJS + React portal.', 'WEB DEV'],
      ['Brand Video Campaign', 'Produced 40+ high-converting short-form ad creatives.', 'VIDEO'],
    ],
    'port-deliverables': [
      ['Discovery & Audit', 'Technical & brand baseline audit within Week 1.', 'MILESTONE 1'],
      ['Execution Sprint', 'Bi-weekly deliverables tracked with client sign-off.', 'MILESTONE 2'],
      ['Monthly Executive Review', 'KPI deck & ROI attribution presented to stakeholders.', 'MILESTONE 3'],
    ],
    'port-assets': [
      ['Brand Guidelines & Typography', 'Centralized logos, palettes, and tone-of-voice kits.', 'ASSETS'],
      ['Ad Creatives & Media Vault', 'Approved campaign videos, banners, and copy decks.', 'MEDIA'],
      ['Technical Documentation', 'Architecture diagrams and API integration specs.', 'DOCS'],
    ],
    'port-retainers': [
      ['Standard Growth Retainer', 'Monthly recurring SEO + performance management.', 'RETAINER'],
      ['Dedicated Engineering Pod', 'Full-time web developer + manager allocation.', 'DEDICATED'],
      ['Creative Studio Pack', 'Monthly video editing & social content pipeline.', 'STUDIO'],
    ],
    'staff-departments': [
      ['Executive & Management', 'SUPER_ADMIN, MANAGEMENT', 'LEADERSHIP'],
      ['Sales Division', 'SALES_MANAGER, SALES_EXECUTIVE', 'REVENUE'],
      ['Marketing Division', 'MARKETING_MANAGER, MARKETING_EXECUTIVE', 'GROWTH'],
      ['Editing Studio', 'EDITING_MANAGER, VIDEO_EDITOR', 'CREATIVE'],
      ['Engineering & Web', 'DEVELOPMENT_MANAGER, WEB_DEVELOPER', 'TECH'],
      ['Finance & Accounts', 'ACCOUNTS_MANAGER, FINANCE_EXECUTIVE', 'FINANCE'],
    ],
    'staff-roles': [
      ['SUPER_ADMIN', 'Full Admin Portal: all modules, user access control, edits & activities.', 'FULL ACCESS'],
      ['MANAGEMENT / SALES_MANAGER', 'All org leads & dashboard; module access controlled by Admin.', 'MANAGER'],
      ['SALES_EXECUTIVE', 'Assigned leads only; module access controlled by Admin.', 'EXECUTIVE'],
    ],
    'staff-attendance': [
      ['Shift Standard', '10:00 AM – 7:00 PM IST (Mon–Sat)', 'POLICY'],
      ['Leave & Availability', 'Track daily attendance & remote check-ins.', 'ATTENDANCE'],
    ],
    'staff-performance': [
      ['Monthly Conversion Target', '25%+ Lead-to-Client conversion benchmark', 'KPI'],
      ['Sales Ownership', 'Leads scoped by assigneeId for Executives', 'RBAC'],
    ],
  };

  function loadActivityStore() {
    try {
      const raw = localStorage.getItem('agenvy_activities_v1');
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function saveActivityStore(store) {
    localStorage.setItem('agenvy_activities_v1', JSON.stringify(store));
  }

  function loadCardStore() {
    try {
      const raw = localStorage.getItem('agenvy_cards_v1');
      return raw ? { ...DEFAULT_CARDS, ...JSON.parse(raw) } : { ...DEFAULT_CARDS };
    } catch (_) {
      return { ...DEFAULT_CARDS };
    }
  }

  function saveCardStore(store) {
    localStorage.setItem('agenvy_cards_v1', JSON.stringify(store));
  }

  const state = {
    accessToken: localStorage.getItem('agenvy_access') || '',
    refreshToken: localStorage.getItem('agenvy_refresh') || '',
    page: 1,
    total: 0,
    currentView: 'biz-overview',
    user: null,
    isAdmin: false,
    perms: { business: true, portfolio: true, staff: true, leads: true, export: true, edit: false },
    dashboard: null,
    editingLeadId: null,
    editingUserId: null,
    editingClientId: null,
    editingCardRef: null, // { view, index }
    activityTarget: null, // { type: 'module' | 'lead', key }
    cardsStore: loadCardStore(),
    activitiesStore: loadActivityStore(),
    pieDimension: 'status',
    tickedKeys: new Set(),
    allLeads: [],
    allUsers: [],
    lastLeadsItems: [],
  };

  const VIEW_META = {
    'biz-overview': ['Business Management', 'Executive Overview'],
    'biz-clients': ['Business Management', 'Clients & Accounts'],
    'biz-revenue': ['Business Management', 'Revenue & Pipeline (INR)'],
    'biz-services': ['Business Management', 'Services & Offerings'],
    'biz-targets': ['Business Management', 'Targets & Forecasts'],
    'biz-org': ['Business Management', 'Organization Settings'],
    'port-overview': ['Portfolio Management', 'Portfolio Overview'],
    'port-projects': ['Portfolio Management', 'Active Projects'],
    'port-cases': ['Portfolio Management', 'Service Case Studies'],
    'port-deliverables': ['Portfolio Management', 'Deliverables & Milestones'],
    'port-assets': ['Portfolio Management', 'Client Assets & Brand Kits'],
    'port-retainers': ['Portfolio Management', 'Retainers & Contracts'],
    'staff-directory': ['Staff Management', 'Staff Directory'],
    'staff-departments': ['Staff Management', 'Departments & Teams'],
    'staff-roles': ['Staff Management', 'Roles & Permissions'],
    'staff-attendance': ['Staff Management', 'Attendance & Availability'],
    'staff-performance': ['Staff Management', 'Performance & KPIs'],
    'lead-all': ['Lead Management', 'All Leads'],
    'lead-pipeline': ['Lead Management', 'Sales Pipeline Board'],
    'lead-followups': ['Lead Management', 'Follow-ups & Calls'],
    'lead-converted': ['Lead Management', 'Converted Leads'],
    'lead-lost': ['Lead Management', 'Lost & Archived'],
  };

  const $ = (id) => document.getElementById(id);

  function saveTokens(access, refresh) {
    state.accessToken = access || '';
    state.refreshToken = refresh || '';
    if (access) localStorage.setItem('agenvy_access', access);
    else localStorage.removeItem('agenvy_access');
    if (refresh) localStorage.setItem('agenvy_refresh', refresh);
    else localStorage.removeItem('agenvy_refresh');
  }

  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  function showLogin() {
    $('app-view').classList.add('hidden');
    $('login-view').classList.remove('hidden');
  }

  function showApp() {
    $('login-view').classList.add('hidden');
    $('app-view').classList.remove('hidden');
  }

  async function tryRefresh() {
    if (!state.refreshToken) return false;
    const res = await fetch('/auth/refresh', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken: state.refreshToken }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    saveTokens(data.accessToken, data.refreshToken);
    return true;
  }

  async function api(path, options = {}, allowRetry = true) {
    const headers = { ...(options.headers || {}) };
    if (options.body && !headers['content-type']) headers['content-type'] = 'application/json';
    if (state.accessToken) headers.authorization = `Bearer ${state.accessToken}`;

    const res = await fetch(path, { ...options, headers });
    if (res.status === 401 && allowRetry && state.refreshToken && path !== '/auth/login') {
      const refreshed = await tryRefresh();
      if (refreshed) return api(path, options, false);
      saveTokens('', '');
      showLogin();
      throw new Error('Session expired. Please sign in again.');
    }

    const text = await res.text();
    const data = text ? JSON.parse(text) : {};
    if (!res.ok) {
      const msg = Array.isArray(data.message) ? data.message.join(', ') : data.message || `Request failed (${res.status})`;
      throw new Error(msg);
    }
    return data;
  }

  function formatINR(val) {
    const num = Number(val || 0);
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(num);
  }

  function formatDate(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  }

  function toDatetimeLocal(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function closeAllDropdowns() {
    document.querySelectorAll('.dropdown-menu').forEach((m) => m.classList.add('hidden'));
  }

  function hideAllPanels() {
    $('panel-executive').classList.add('hidden');
    $('panel-leads').classList.add('hidden');
    $('panel-pipeline').classList.add('hidden');
    $('panel-module').classList.add('hidden');
  }

  function setActiveNav(view) {
    const [mod, sec] = VIEW_META[view] || ['Business Management', 'Executive Overview'];
    $('crumb-module').textContent = mod;
    $('crumb-section').textContent = sec;

    document.querySelectorAll('.dropdown-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });
    document.querySelectorAll('.top-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === view);
    });
    const modKey = view.split('-')[0];
    const map = { biz: 'business', port: 'portfolio', staff: 'staff', lead: 'leads' };
    document.querySelectorAll('.nav-dropdown').forEach((dd) => {
      dd.classList.toggle('active', dd.dataset.module === map[modKey]);
    });
  }

  async function loadDashboard() {
    const d = await api('/dashboard');
    state.dashboard = d;
    $('kpi-total-leads').textContent = d.totalLeads;
    $('kpi-converted').textContent = d.convertedLeads;
    $('kpi-conversion-pct').textContent = `${d.conversionPct}% conversion`;
    $('kpi-clients').textContent = d.totalClients;
    $('kpi-clients-month').textContent = `${d.newClientsThisMonth} new this month`;
    $('kpi-pipeline').textContent = formatINR(d.openPipelineINR);
  }

  const PIE_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#14b8a6', '#ef4444'];

  function xmlEscape(v) {
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function downloadExcel(filename, sheetName, headers, rows) {
    const headerCells = headers.map((h) => `<Cell ss:StyleID="hdr"><Data ss:Type="String">${xmlEscape(h)}</Data></Cell>`).join('');
    const dataRows = rows.map((r) => {
      const cells = r.map((val) => {
        const isNum = typeof val === 'number' && Number.isFinite(val);
        return `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${xmlEscape(val)}</Data></Cell>`;
      }).join('');
      return `<Row>${cells}</Row>`;
    }).join('');

    const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="hdr"><Font ss:Bold="1"/></Style>
 </Styles>
 <Worksheet ss:Name="${xmlEscape(sheetName.slice(0, 31))}">
  <Table>
   <Row>${headerCells}</Row>
   ${dataRows}
  </Table>
 </Worksheet>
</Workbook>`;

    const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename.endsWith('.xls') ? filename : `${filename}.xls`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${a.download}`);
  }

  function exportLeadsExcel(items, filename = 'agenvy-leads') {
    const headers = ['Lead ID', 'Client Name', 'Company', 'Phone', 'Email', 'Location', 'Service', 'Source', 'Expected Value (INR)', 'Status', 'Created At'];
    const rows = items.map((l) => [
      l.leadId,
      l.clientName,
      l.companyName || '',
      l.phone,
      l.email || '',
      l.location || '',
      l.service,
      l.source,
      Number(l.expectedValue || 0),
      l.status,
      formatDate(l.createdAt),
    ]);
    downloadExcel(filename, 'Agenvy Leads', headers, rows);
  }

  function getUserFilteredLeads() {
    const stage = $('dash-stage').value;
    const service = $('dash-service').value;
    const source = $('dash-source').value;
    return state.allLeads.filter((l) => {
      if (stage && l.status !== stage) return false;
      if (service && l.service !== service) return false;
      if (source && l.source !== source) return false;
      return true;
    });
  }

  function getFilteredPieItems() {
    const base = getUserFilteredLeads();
    if (!state.tickedKeys.size) return base;
    const dim = state.pieDimension;
    return base.filter((l) => state.tickedKeys.has(String(l[dim] || 'Unspecified')));
  }

  function renderPieDataTable() {
    const filtered = getFilteredPieItems();
    const tbody = $('pie-data-tbody');
    tbody.textContent = '';

    if (state.tickedKeys.size) {
      const selected = Array.from(state.tickedKeys).join(', ');
      $('pie-data-title').textContent = `Filtered Data: ${selected}`;
      $('pie-data-subtitle').textContent = `Showing ${filtered.length} matching record(s)`;
    } else {
      $('pie-data-title').textContent = 'All Dashboard Data';
      $('pie-data-subtitle').textContent = `Showing ${filtered.length} record(s) — tick slices in the pie chart to filter`;
    }

    if (!filtered.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 8;
      td.className = 'empty-cell';
      td.textContent = 'No records match the current filter / ticked slice(s).';
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    for (const lead of filtered) {
      const tr = document.createElement('tr');
      tr.className = 'clickable';
      tr.addEventListener('click', () => openLeadDetail(lead.id));
      const cells = [
        lead.leadId,
        lead.companyName ? `${lead.clientName} (${lead.companyName})` : lead.clientName,
        lead.phone,
        lead.service,
        lead.source,
        formatINR(lead.expectedValue),
      ];
      for (const val of cells) {
        const td = document.createElement('td');
        td.textContent = val;
        tr.appendChild(td);
      }
      const statusTd = document.createElement('td');
      const badge = document.createElement('span');
      badge.className = `badge badge-${lead.status}`;
      badge.textContent = lead.status;
      statusTd.appendChild(badge);
      tr.appendChild(statusTd);

      const dateTd = document.createElement('td');
      dateTd.textContent = formatDate(lead.createdAt);
      tr.appendChild(dateTd);
      tbody.appendChild(tr);
    }
  }

  function renderSpeedometerGauge(pct) {
    const wrap = $('gauge-wrap');
    wrap.textContent = '';
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 220 140');
    svg.setAttribute('class', 'gauge-svg');

    const arc = (startDeg, endDeg, color) => {
      const toRad = (d) => (d * Math.PI) / 180;
      const r = 74;
      const cx = 110;
      const cy = 104;
      const x1 = cx + r * Math.cos(toRad(startDeg));
      const y1 = cy + r * Math.sin(toRad(startDeg));
      const x2 = cx + r * Math.cos(toRad(endDeg));
      const y2 = cy + r * Math.sin(toRad(endDeg));
      const p = document.createElementNS(svgNS, 'path');
      p.setAttribute('d', `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`);
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', color);
      p.setAttribute('stroke-width', '22');
      return p;
    };

    // Red (180..225), Yellow (225..270), Green (270..360)
    svg.appendChild(arc(180, 225, '#f43f5e'));
    svg.appendChild(arc(225, 270, '#facc15'));
    svg.appendChild(arc(270, 360, '#34d399'));

    const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
    const angleRad = ((180 + (clamped / 100) * 180) * Math.PI) / 180;
    const nx = 110 + 62 * Math.cos(angleRad);
    const ny = 104 + 62 * Math.sin(angleRad);

    const needle = document.createElementNS(svgNS, 'line');
    needle.setAttribute('x1', '110');
    needle.setAttribute('y1', '104');
    needle.setAttribute('x2', nx.toFixed(1));
    needle.setAttribute('y2', ny.toFixed(1));
    needle.setAttribute('stroke', '#111827');
    needle.setAttribute('stroke-width', '3.5');
    needle.setAttribute('stroke-linecap', 'round');

    const hub = document.createElementNS(svgNS, 'circle');
    hub.setAttribute('cx', '110');
    hub.setAttribute('cy', '104');
    hub.setAttribute('r', '5');
    hub.setAttribute('fill', '#111827');

    const label = document.createElementNS(svgNS, 'text');
    label.setAttribute('x', '110');
    label.setAttribute('y', '132');
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('font-size', '18');
    label.setAttribute('font-weight', '700');
    label.setAttribute('fill', '#111827');
    label.textContent = `${clamped.toFixed(1)}%`;

    svg.append(needle, hub, label);
    wrap.appendChild(svg);
  }

  function renderSalesTrendChart(leads) {
    const wrap = $('chart-sales-trend');
    wrap.textContent = '';
    const svgNS = 'http://www.w3.org/2000/svg';
    const w = 520;
    const h = 185;
    const padL = 38;
    const padR = 16;
    const padT = 16;
    const padB = 26;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const now = new Date();
    const labels = [];
    const vals = [];
    for (let i = 7; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      labels.push(dt.toLocaleString('en-US', { month: 'short', year: '2-digit' }));
      const sum = leads
        .filter((l) => l.status === 'CONVERTED' && (l.createdAt || '').startsWith(ym))
        .reduce((s, l) => s + Number(l.expectedValue || 0), 0);
      vals.push(sum);
    }

    const maxV = Math.max(1, ...vals);
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('class', 'trend-svg');

    for (let i = 0; i <= 2; i++) {
      const y = padT + (plotH * i) / 2;
      const line = document.createElementNS(svgNS, 'line');
      line.setAttribute('x1', String(padL));
      line.setAttribute('x2', String(w - padR));
      line.setAttribute('y1', String(y));
      line.setAttribute('y2', String(y));
      line.setAttribute('stroke', '#e5e7eb');
      svg.appendChild(line);

      const yLbl = document.createElementNS(svgNS, 'text');
      yLbl.setAttribute('x', String(padL - 4));
      yLbl.setAttribute('y', String(y + 3));
      yLbl.setAttribute('text-anchor', 'end');
      yLbl.setAttribute('font-size', '8');
      yLbl.setAttribute('fill', '#6b7280');
      const v = i === 0 ? maxV : i === 1 ? maxV / 2 : 0;
      yLbl.textContent = v ? formatCompactINR(v) : '0';
      svg.appendChild(yLbl);
    }

    const pts = vals.map((v, i) => {
      const x = padL + (i * plotW) / Math.max(1, vals.length - 1);
      const y = padT + plotH - (v / maxV) * plotH;
      return [x, y];
    });

    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' '));
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#3b82f6');
    path.setAttribute('stroke-width', '2.2');
    svg.appendChild(path);

    pts.forEach(([x, y], i) => {
      const c = document.createElementNS(svgNS, 'circle');
      c.setAttribute('cx', x.toFixed(1));
      c.setAttribute('cy', y.toFixed(1));
      c.setAttribute('r', '4');
      c.setAttribute('fill', '#fff');
      c.setAttribute('stroke', '#3b82f6');
      c.setAttribute('stroke-width', '2');
      svg.appendChild(c);

      const t = document.createElementNS(svgNS, 'text');
      t.setAttribute('x', x.toFixed(1));
      t.setAttribute('y', String(h - 6));
      t.setAttribute('text-anchor', 'middle');
      t.setAttribute('font-size', '9');
      t.setAttribute('fill', '#6b7280');
      t.textContent = labels[i];
      svg.appendChild(t);
    });

    wrap.appendChild(svg);
  }

  function renderDealsVsWinRateChart(leads) {
    const wrap = $('chart-deals-winrate');
    wrap.textContent = '';
    const svgNS = 'http://www.w3.org/2000/svg';
    const w = 520;
    const h = 185;
    const padL = 32;
    const padR = 32;
    const padT = 16;
    const padB = 26;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const now = new Date();
    const labels = [];
    const counts = [];
    const rates = [];
    for (let i = 7; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      labels.push(dt.toLocaleString('en-US', { month: 'short', year: '2-digit' }));
      const ml = leads.filter((l) => (l.createdAt || '').startsWith(ym));
      const mWon = ml.filter((l) => l.status === 'CONVERTED').length;
      counts.push(ml.length);
      rates.push(ml.length ? (mWon * 100) / ml.length : 0);
    }

    const maxC = Math.max(1, ...counts);
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('class', 'trend-svg');

    const step = plotW / counts.length;
    const barW = Math.min(26, step * 0.52);
    const linePts = [];

    counts.forEach((c, i) => {
      const cx = padL + step * i + step / 2;
      const bh = c ? Math.max(6, (c / maxC) * plotH) : 3;
      const rect = document.createElementNS(svgNS, 'rect');
      rect.setAttribute('x', (cx - barW / 2).toFixed(1));
      rect.setAttribute('y', (padT + plotH - bh).toFixed(1));
      rect.setAttribute('width', barW.toFixed(1));
      rect.setAttribute('height', bh.toFixed(1));
      rect.setAttribute('rx', '3');
      rect.setAttribute('fill', '#86efac');
      svg.appendChild(rect);

      if (c > 0) {
        const valLbl = document.createElementNS(svgNS, 'text');
        valLbl.setAttribute('x', cx.toFixed(1));
        valLbl.setAttribute('y', (padT + plotH - bh - 4).toFixed(1));
        valLbl.setAttribute('text-anchor', 'middle');
        valLbl.setAttribute('font-size', '8');
        valLbl.setAttribute('fill', '#15803d');
        valLbl.textContent = String(c);
        svg.appendChild(valLbl);
      }

      const ly = padT + plotH - (rates[i] / 100) * plotH;
      linePts.push([cx, ly]);

      const t = document.createElementNS(svgNS, 'text');
      t.setAttribute('x', cx.toFixed(1));
      t.setAttribute('y', String(h - 6));
      t.setAttribute('text-anchor', 'middle');
      t.setAttribute('font-size', '9');
      t.setAttribute('fill', '#6b7280');
      t.textContent = labels[i];
      svg.appendChild(t);
    });

    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', linePts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' '));
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#a855f7');
    path.setAttribute('stroke-width', '2');
    svg.appendChild(path);

    linePts.forEach(([x, y]) => {
      const c = document.createElementNS(svgNS, 'circle');
      c.setAttribute('cx', x.toFixed(1));
      c.setAttribute('cy', y.toFixed(1));
      c.setAttribute('r', '3.5');
      c.setAttribute('fill', '#fff');
      c.setAttribute('stroke', '#a855f7');
      c.setAttribute('stroke-width', '2');
      svg.appendChild(c);
    });

    wrap.appendChild(svg);
  }

  function renderPieBreakdown(items) {
    const wrap = $('pie-chart-wrap');
    const legend = $('pie-legend');
    wrap.textContent = '';
    legend.textContent = '';

    const dim = state.pieDimension;
    const counts = new Map();
    for (const l of items) {
      const key = String(l[dim] || 'Unspecified');
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    const entries = Array.from(counts.entries());
    const total = items.length;
    if (!total) {
      const p = document.createElement('p');
      p.className = 'muted small-text';
      p.textContent = 'No leads for current filter.';
      wrap.appendChild(p);
      return;
    }

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '-100 -100 200 200');
    svg.setAttribute('class', 'pie-svg');

    let startAngle = -Math.PI / 2;
    entries.forEach(([key, count], idx) => {
      const color = PIE_COLORS[idx % PIE_COLORS.length];
      const sliceAngle = (count / total) * Math.PI * 2;
      const endAngle = startAngle + sliceAngle;
      const isTicked = state.tickedKeys.has(key);

      const onToggle = () => {
        if (state.tickedKeys.has(key)) state.tickedKeys.delete(key);
        else state.tickedKeys.add(key);
        refreshExecutiveCharts();
      };

      if (entries.length === 1) {
        const circle = document.createElementNS(svgNS, 'circle');
        circle.setAttribute('cx', '0');
        circle.setAttribute('cy', '0');
        circle.setAttribute('r', '84');
        circle.setAttribute('fill', color);
        circle.setAttribute('class', `pie-slice${isTicked ? ' ticked' : ''}`);
        circle.addEventListener('click', onToggle);
        svg.appendChild(circle);
      } else {
        const x1 = Math.cos(startAngle) * 84;
        const y1 = Math.sin(startAngle) * 84;
        const x2 = Math.cos(endAngle) * 84;
        const y2 = Math.sin(endAngle) * 84;
        const largeArc = sliceAngle > Math.PI ? 1 : 0;
        const path = document.createElementNS(svgNS, 'path');
        path.setAttribute('d', `M 0 0 L ${x1.toFixed(2)} ${y1.toFixed(2)} A 84 84 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`);
        path.setAttribute('fill', color);
        path.setAttribute('class', `pie-slice${isTicked ? ' ticked' : ''}`);
        path.addEventListener('click', onToggle);
        svg.appendChild(path);
      }
      startAngle = endAngle;

      const row = document.createElement('label');
      row.className = `pie-legend-item${isTicked ? ' ticked' : ''}`;
      const left = document.createElement('span');
      left.className = 'pie-legend-left';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = isTicked;
      cb.addEventListener('change', onToggle);
      const swatch = document.createElement('span');
      swatch.className = 'pie-swatch';
      swatch.style.background = color;
      const lbl = document.createElement('span');
      lbl.textContent = key;
      left.append(cb, swatch, lbl);

      const pct = Math.round((count / total) * 100);
      const right = document.createElement('span');
      right.textContent = `${count} (${pct}%)`;
      row.append(left, right);
      legend.appendChild(row);
    });

    wrap.appendChild(svg);
  }

  function populateUserFilters(leads) {
    const fill = (id, field, label) => {
      const sel = $(id);
      const prev = sel.value;
      sel.textContent = '';
      const all = document.createElement('option');
      all.value = '';
      all.textContent = label;
      sel.appendChild(all);
      const vals = Array.from(new Set(leads.map((l) => l[field]).filter(Boolean))).sort();
      for (const v of vals) {
        const o = document.createElement('option');
        o.value = v;
        o.textContent = v;
        sel.appendChild(o);
      }
      sel.value = prev;
    };
    fill('dash-service', 'service', 'All Services');
    fill('dash-source', 'source', 'All Sources');
  }

  function refreshExecutiveCharts() {
    const leads = getUserFilteredLeads();
    const won = leads.filter((l) => l.status === 'CONVERTED');
    const lost = leads.filter((l) => l.status === 'LOST');
    const open = leads.filter((l) => FLOW.includes(l.status));

    const wonVal = won.reduce((s, l) => s + Number(l.expectedValue || 0), 0);
    const lostVal = lost.reduce((s, l) => s + Number(l.expectedValue || 0), 0);
    const openVal = open.reduce((s, l) => s + Number(l.expectedValue || 0), 0);
    const totalVal = leads.reduce((s, l) => s + Number(l.expectedValue || 0), 0);
    const avgDeal = leads.length ? totalVal / leads.length : 0;
    const convPct = leads.length ? (won.length * 100) / leads.length : 0;

    renderSpeedometerGauge(convPct);
    $('z-won-amount').textContent = formatCompactINR(wonVal);
    $('z-won-count').textContent = String(won.length);
    $('z-avg-deal').textContent = formatCompactINR(avgDeal);
    $('z-open-pipeline').textContent = formatCompactINR(openVal);
    $('z-total-sales').textContent = formatCompactINR(totalVal);
    $('z-total-clients').textContent = String(state.dashboard?.totalClients ?? won.length);
    $('z-lost-amount').textContent = formatCompactINR(lostVal);
    $('z-lost-count').textContent = String(lost.length);

    renderSalesTrendChart(leads);
    renderDealsVsWinRateChart(leads);
    renderPieBreakdown(leads);
    renderPieDataTable();
  }

  function renderLeads(items) {
    const tbody = $('leads-tbody');
    tbody.textContent = '';
    if (!items.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 9;
      td.className = 'empty-cell';
      td.textContent = 'No leads found for this filter.';
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    for (const lead of items) {
      const tr = document.createElement('tr');
      tr.className = 'clickable';
      tr.addEventListener('click', () => openLeadDetail(lead.id));

      const cells = [
        lead.leadId,
        lead.companyName ? `${lead.clientName} (${lead.companyName})` : lead.clientName,
        lead.phone,
        lead.service,
        lead.source,
        formatINR(lead.expectedValue),
      ];
      for (const val of cells) {
        const td = document.createElement('td');
        td.textContent = val;
        tr.appendChild(td);
      }

      const statusTd = document.createElement('td');
      const badge = document.createElement('span');
      badge.className = `badge badge-${lead.status}`;
      badge.textContent = lead.status;
      statusTd.appendChild(badge);
      tr.appendChild(statusTd);

      const dateTd = document.createElement('td');
      dateTd.textContent = formatDate(lead.createdAt);
      tr.appendChild(dateTd);

      const actTd = document.createElement('td');
      if (state.isAdmin) {
        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'btn btn-secondary btn-sm';
        editBtn.textContent = 'Edit';
        editBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openEditLeadModal(lead);
        });
        actTd.appendChild(editBtn);
      } else {
        actTd.textContent = '—';
      }
      tr.appendChild(actTd);

      tbody.appendChild(tr);
    }
  }

  async function loadLeads(overrideStatus = null, filterFollowUp = false) {
    const params = new URLSearchParams({ page: String(state.page) });
    const q = $('filter-q').value.trim();
    const status = overrideStatus !== null ? overrideStatus : $('filter-status').value;
    if (q) params.set('q', q);
    if (status) params.set('status', status);

    const data = await api(`/leads?${params.toString()}`);
    state.total = data.total;
    const items = filterFollowUp ? data.items.filter((l) => Boolean(l.followUpAt)) : data.items;
    state.lastLeadsItems = items;
    renderLeads(items);

    const totalPages = Math.max(1, Math.ceil(data.total / 25));
    $('page-info').textContent = `Page ${state.page} of ${totalPages} (${items.length} shown / ${data.total} total)`;
    $('btn-prev').disabled = state.page <= 1;
    $('btn-next').disabled = state.page >= totalPages;
  }

  async function renderKanban() {
    const data = await api('/leads?page=1');
    const board = $('kanban-board');
    board.textContent = '';

    for (const stage of [...FLOW, 'CONVERTED']) {
      const col = document.createElement('div');
      col.className = 'kanban-col';
      const head = document.createElement('div');
      head.className = 'kanban-col-head';
      const stageItems = data.items.filter((l) => l.status === stage);
      const title = document.createElement('span');
      title.textContent = stage;
      const cnt = document.createElement('span');
      cnt.className = 'badge';
      cnt.textContent = String(stageItems.length);
      head.append(title, cnt);
      col.appendChild(head);

      for (const l of stageItems) {
        const card = document.createElement('div');
        card.className = 'kanban-card';
        card.addEventListener('click', () => openLeadDetail(l.id));
        const name = document.createElement('strong');
        name.textContent = l.clientName;
        const sub = document.createElement('span');
        sub.className = 'muted small-text';
        sub.textContent = `${l.leadId} • ${l.service}`;
        const val = document.createElement('span');
        val.className = 'small-text';
        val.textContent = formatINR(l.expectedValue);
        card.append(name, sub, val);
        if (state.isAdmin) {
          const eb = document.createElement('button');
          eb.type = 'button';
          eb.className = 'btn btn-secondary btn-sm';
          eb.textContent = 'Edit';
          eb.addEventListener('click', (e) => {
            e.stopPropagation();
            openEditLeadModal(l);
          });
          card.appendChild(eb);
        }
        col.appendChild(card);
      }
      board.appendChild(col);
    }
  }

  function makeInfoCards(cards, editableView = null) {
    const grid = document.createElement('div');
    grid.className = 'info-grid';
    cards.forEach(([title, desc, tag], index) => {
      const c = document.createElement('div');
      c.className = 'info-card';
      const head = document.createElement('div');
      head.className = 'info-card-head';
      if (tag) {
        const b = document.createElement('span');
        b.className = 'badge';
        b.textContent = tag;
        head.appendChild(b);
      }
      if (editableView) {
        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'btn btn-secondary btn-sm';
        editBtn.textContent = 'Edit';
        editBtn.addEventListener('click', () => openEditCardModal(editableView, index));
        head.appendChild(editBtn);
      }
      if (head.childNodes.length) c.appendChild(head);

      const h = document.createElement('h3');
      h.textContent = title;
      const p = document.createElement('p');
      p.textContent = desc;
      c.append(h, p);
      grid.appendChild(c);
    });
    return grid;
  }

  function makeTable(headers, rows, rowActions = null) {
    const wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    const table = document.createElement('table');
    const thead = document.createElement('thead');
    const trh = document.createElement('tr');
    for (const h of headers) {
      const th = document.createElement('th');
      th.textContent = h;
      trh.appendChild(th);
    }
    thead.appendChild(trh);
    const tbody = document.createElement('tbody');
    if (!rows.length) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = headers.length;
      td.className = 'empty-cell';
      td.textContent = 'No records available yet.';
      tr.appendChild(td);
      tbody.appendChild(tr);
    } else {
      rows.forEach((r, idx) => {
        const tr = document.createElement('tr');
        for (const val of r) {
          const td = document.createElement('td');
          td.textContent = val;
          tr.appendChild(td);
        }
        if (rowActions) {
          const td = document.createElement('td');
          td.appendChild(rowActions(idx));
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      });
    }
    table.append(thead, tbody);
    wrap.appendChild(table);
    return wrap;
  }

  function openEditClientModal(client) {
    state.editingClientId = client.id;
    $('edit-client-error').classList.add('hidden');
    const form = $('edit-client-form');
    form.elements.name.value = client.name;
    form.elements.active.checked = Boolean(client.active);
    $('modal-edit-client').classList.remove('hidden');
  }

  function openEditUserModal(user) {
    state.editingUserId = user.id;
    $('edit-user-error').classList.add('hidden');
    const form = $('edit-user-form');
    form.elements.name.value = user.name;
    form.elements.role.value = user.role;
    form.elements.password.value = '';
    form.elements.active.checked = Boolean(user.active);
    const p = user.permissions || {};
    form.elements.perm_business.checked = p.business !== false;
    form.elements.perm_portfolio.checked = p.portfolio !== false;
    form.elements.perm_staff.checked = p.staff ?? (user.role === 'SUPER_ADMIN' || user.role === 'MANAGEMENT' || user.role === 'SALES_MANAGER');
    form.elements.perm_leads.checked = p.leads !== false;
    form.elements.perm_export.checked = p.export !== false;
    form.elements.perm_edit.checked = p.edit ?? (user.role === 'SUPER_ADMIN');
    $('modal-edit-user').classList.remove('hidden');
  }

  function openAddActivityModal(type, key) {
    state.activityTarget = { type, key };
    $('activity-form').reset();
    $('modal-activity').classList.remove('hidden');
  }

  function appendActivitySection(container, view) {
    const box = document.createElement('div');
    box.className = 'activity-box';
    const head = document.createElement('div');
    head.className = 'activity-box-head';
    const h3 = document.createElement('h3');
    h3.textContent = 'Module Activity Log';
    head.appendChild(h3);
    if (state.isAdmin) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-primary btn-sm';
      btn.textContent = '+ Add Activity';
      btn.addEventListener('click', () => openAddActivityModal('module', view));
      head.appendChild(btn);
    }
    box.appendChild(head);

    const list = document.createElement('ul');
    list.className = 'history-list';
    const items = state.activitiesStore[view] || [];
    if (!items.length) {
      const li = document.createElement('li');
      const sp = document.createElement('span');
      sp.className = 'muted';
      sp.textContent = 'No activities recorded yet.';
      li.appendChild(sp);
      list.appendChild(li);
    } else {
      for (const it of items) {
        const li = document.createElement('li');
        const txt = document.createElement('span');
        txt.textContent = it.note;
        const dt = document.createElement('span');
        dt.className = 'muted';
        dt.textContent = `${it.by || 'Admin'} • ${formatDate(it.at)}`;
        li.append(txt, dt);
        list.appendChild(li);
      }
    }
    box.appendChild(list);
    container.appendChild(box);
  }

  function openEditCardModal(view, index) {
    state.editingCardRef = { view, index };
    const form = $('edit-card-form');
    if (index === -1) {
      $('modal-edit-card-title').textContent = 'Add Item';
      form.reset();
    } else {
      $('modal-edit-card-title').textContent = 'Edit Item';
      const [title, desc, tag] = state.cardsStore[view][index];
      form.elements.title.value = title;
      form.elements.desc.value = desc;
      form.elements.tag.value = tag || '';
    }
    $('modal-edit-card').classList.remove('hidden');
  }

  async function renderModuleView(view) {
    const [, title] = VIEW_META[view];
    $('module-title').textContent = title;
    const subtitle = $('module-subtitle');
    const actions = $('module-actions');
    const body = $('module-body');
    actions.textContent = '';
    body.textContent = '';

    if (view === 'biz-clients') {
      subtitle.textContent = state.isAdmin
        ? 'Live client accounts converted from sales pipeline (Admin Edit enabled)'
        : 'Live client accounts converted from sales pipeline';
      const clients = await api('/clients');
      const expBtn = document.createElement('button');
      expBtn.type = 'button';
      expBtn.className = 'btn btn-success btn-sm';
      expBtn.textContent = 'Download Excel';
      expBtn.addEventListener('click', () => downloadExcel(
        'agenvy-clients',
        'Clients',
        ['Client Name', 'Service', 'Phone', 'Deal Value (INR)', 'Status', 'Onboarded'],
        clients.map((c) => [c.name, c.lead?.service || '', c.lead?.phone || '', Number(c.lead?.expectedValue || 0), c.active ? 'ACTIVE' : 'INACTIVE', formatDate(c.createdAt)]),
      ));
      actions.appendChild(expBtn);
      const headers = ['Client Name', 'Service', 'Phone', 'Deal Value (INR)', 'Status', 'Onboarded'];
      if (state.isAdmin) headers.push('Actions');
      body.appendChild(makeTable(
        headers,
        clients.map((c) => [
          c.name,
          c.lead?.service || '—',
          c.lead?.phone || '—',
          formatINR(c.lead?.expectedValue || 0),
          c.active ? 'ACTIVE' : 'INACTIVE',
          formatDate(c.createdAt),
        ]),
        state.isAdmin
          ? (idx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn btn-secondary btn-sm';
            btn.textContent = 'Edit';
            btn.addEventListener('click', () => openEditClientModal(clients[idx]));
            return btn;
          }
          : null,
      ));
      return;
    }

    if (view === 'biz-revenue') {
      subtitle.textContent = 'Enterprise revenue & pipeline summary (IST month boundary)';
      const d = state.dashboard || await api('/dashboard');
      const revCards = state.cardsStore[view] || [
        ['Open Pipeline Value', formatINR(d.openPipelineINR), 'LIVE INR'],
        ['Conversion Rate', `${d.conversionPct}% (${d.convertedLeads}/${d.totalLeads})`, 'FUNNEL'],
        ['New Clients This Month', `${d.newClientsThisMonth} onboarded`, 'IST MONTH'],
      ];
      if (!state.cardsStore[view]) state.cardsStore[view] = revCards;
      if (state.isAdmin) {
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'btn btn-primary btn-sm';
        addBtn.textContent = '+ Add Item';
        addBtn.addEventListener('click', () => openEditCardModal(view, -1));
        actions.appendChild(addBtn);
      }
      body.appendChild(makeInfoCards(state.cardsStore[view], state.isAdmin ? view : null));
      appendActivitySection(body, view);
      return;
    }

    if (view === 'biz-services' || view === 'biz-targets' || view === 'biz-org') {
      subtitle.textContent = state.isAdmin
        ? 'Admin Portal: Click Edit on any card or add activities below'
        : 'Enterprise business configuration (Admin only for edits)';
      if (state.isAdmin) {
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'btn btn-primary btn-sm';
        addBtn.textContent = '+ Add Item';
        addBtn.addEventListener('click', () => openEditCardModal(view, -1));
        actions.appendChild(addBtn);
      }
      body.appendChild(makeInfoCards(state.cardsStore[view] || [], state.isAdmin ? view : null));
      appendActivitySection(body, view);
      return;
    }

    if (view.startsWith('port-')) {
      if (view === 'port-overview' || view === 'port-projects') {
        const clients = await api('/clients');
        subtitle.textContent = state.isAdmin
          ? 'Active client portfolios & delivery engagements (Admin Edit & Activity enabled)'
          : 'Active client portfolios & delivery engagements';
        const headers = ['Account', 'Service Vertical', 'Contract Value', 'Status', 'Started'];
        if (state.isAdmin) headers.push('Actions');
        body.appendChild(clients.length
          ? makeTable(
            headers,
            clients.map((c) => [
              c.name,
              c.lead?.service || '—',
              formatINR(c.lead?.expectedValue || 0),
              c.active ? 'ACTIVE' : 'PAUSED',
              formatDate(c.createdAt),
            ]),
            state.isAdmin
              ? (idx) => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'btn btn-secondary btn-sm';
                btn.textContent = 'Edit';
                btn.addEventListener('click', () => openEditClientModal(clients[idx]));
                return btn;
              }
              : null,
          )
          : makeInfoCards([
            ['No Active Client Projects Yet', 'Convert a lead from NEGOTIATION to automatically create a client portfolio project.', 'PORTFOLIO'],
          ]));
        appendActivitySection(body, view);
        return;
      }
      subtitle.textContent = state.isAdmin
        ? 'Portfolio governance, case studies, and client delivery assets (Admin Edit enabled)'
        : 'Portfolio governance, case studies, and client delivery assets';
      if (state.isAdmin) {
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'btn btn-primary btn-sm';
        addBtn.textContent = '+ Add Item';
        addBtn.addEventListener('click', () => openEditCardModal(view, -1));
        actions.appendChild(addBtn);
      }
      body.appendChild(makeInfoCards(state.cardsStore[view] || [], state.isAdmin ? view : null));
      appendActivitySection(body, view);
      return;
    }

    if (view === 'staff-directory') {
      subtitle.textContent = state.isAdmin
        ? 'Admin Portal: Manage staff roles, module access permissions & activities'
        : 'Live enterprise staff accounts & roles';
      if (state.isAdmin) {
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'btn btn-primary btn-sm';
        addBtn.textContent = '+ Add Staff';
        addBtn.addEventListener('click', () => $('btn-new-user').click());
        actions.appendChild(addBtn);
      }

      try {
        const users = await api('/users');
        const expBtn = document.createElement('button');
        expBtn.type = 'button';
        expBtn.className = 'btn btn-success btn-sm';
        expBtn.textContent = 'Download Excel';
        expBtn.addEventListener('click', () => downloadExcel(
          'agenvy-staff',
          'Staff Directory',
          ['Name', 'Corporate Email', 'Role', 'Status'],
          users.map((u) => [u.name, u.email, u.role, u.active ? 'ACTIVE' : 'INACTIVE']),
        ));
        actions.appendChild(expBtn);
        const headers = ['Name', 'Corporate Email', 'Role', 'Status'];
        if (state.isAdmin) headers.push('Access / Edit');
        body.appendChild(makeTable(
          headers,
          users.map((u) => [u.name, u.email, u.role, u.active ? 'ACTIVE' : 'INACTIVE']),
          state.isAdmin
            ? (idx) => {
              const btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'btn btn-secondary btn-sm';
              btn.textContent = 'Edit & Access';
              btn.addEventListener('click', () => openEditUserModal(users[idx]));
              return btn;
            }
            : null,
        ));
      } catch (err) {
        body.appendChild(makeInfoCards([['Access Restricted', err.message, 'RBAC']]));
      }
      appendActivitySection(body, view);
      return;
    }

    if (view === 'staff-departments' || view === 'staff-roles' || view === 'staff-attendance' || view === 'staff-performance') {
      subtitle.textContent = state.isAdmin
        ? 'Admin Portal: Click Edit on any card or add staff activities below'
        : 'Staff governance & workforce metrics';
      if (state.isAdmin) {
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'btn btn-primary btn-sm';
        addBtn.textContent = '+ Add Item';
        addBtn.addEventListener('click', () => openEditCardModal(view, -1));
        actions.appendChild(addBtn);
      }
      body.appendChild(makeInfoCards(state.cardsStore[view] || [], state.isAdmin ? view : null));
      appendActivitySection(body, view);
    }
  }

  async function navigate(view) {
    state.currentView = view;
    closeAllDropdowns();
    setActiveNav(view);
    hideAllPanels();

    if (view === 'biz-overview') {
      $('kpi-strip').classList.add('hidden');
      $('panel-executive').classList.remove('hidden');
      const [, leads] = await Promise.all([
        loadDashboard(),
        api('/leads?page=1'),
      ]);
      state.allLeads = leads.items;
      populateUserFilters(leads.items);
      refreshExecutiveCharts();
      return;
    }

    $('kpi-strip').classList.remove('hidden');

    if (view === 'lead-pipeline') {
      $('panel-pipeline').classList.remove('hidden');
      await Promise.all([loadDashboard(), renderKanban()]);
      return;
    }

    if (view === 'lead-all' || view === 'lead-followups' || view === 'lead-converted' || view === 'lead-lost') {
      $('panel-leads').classList.remove('hidden');
      state.page = 1;
      const statusMap = {
        'lead-all': '',
        'lead-followups': '',
        'lead-converted': 'CONVERTED',
        'lead-lost': 'LOST',
      };
      $('filter-status').value = statusMap[view];
      await Promise.all([loadDashboard(), loadLeads(statusMap[view], view === 'lead-followups')]);
      return;
    }

    $('panel-module').classList.remove('hidden');
    await Promise.all([loadDashboard(), renderModuleView(view)]);
  }

  async function openLeadDetail(id) {
    $('detail-error').classList.add('hidden');
    const lead = await api(`/leads/${id}`);
    $('detail-lead-id').textContent = lead.leadId;
    $('detail-title').textContent = lead.clientName;

    const meta = $('detail-meta');
    meta.textContent = '';
    const fields = [
      ['Status', lead.status],
      ['Phone', lead.phone],
      ['Company', lead.companyName || '—'],
      ['Email', lead.email || '—'],
      ['Location', lead.location || '—'],
      ['Service', lead.service],
      ['Source', lead.source],
      ['Expected Value', formatINR(lead.expectedValue)],
      ['Follow-up', formatDate(lead.followUpAt)],
      ['Remarks', lead.remarks || '—'],
    ];
    for (const [label, value] of fields) {
      const div = document.createElement('div');
      div.className = 'detail-item';
      const span = document.createElement('span');
      span.textContent = label;
      const strong = document.createElement('strong');
      strong.textContent = value;
      div.append(span, strong);
      meta.appendChild(div);
    }

    const actions = $('detail-actions');
    actions.textContent = '';

    if (state.isAdmin) {
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-secondary';
      editBtn.textContent = 'Edit Lead';
      editBtn.addEventListener('click', () => {
        $('modal-detail').classList.add('hidden');
        openEditLeadModal(lead);
      });
      actions.appendChild(editBtn);

      const actBtn = document.createElement('button');
      actBtn.type = 'button';
      actBtn.className = 'btn btn-primary';
      actBtn.textContent = '+ Add Activity';
      actBtn.addEventListener('click', () => openAddActivityModal('lead', lead.id));
      actions.appendChild(actBtn);
    }

    const idx = FLOW.indexOf(lead.status);
    if (idx >= 0 && idx < FLOW.length - 1) {
      const nextStatus = FLOW[idx + 1];
      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'btn btn-primary';
      nextBtn.textContent = `Move to ${nextStatus}`;
      nextBtn.addEventListener('click', () => moveLeadStatus(lead.id, nextStatus));
      actions.appendChild(nextBtn);
    }
    if (lead.status === 'NEGOTIATION') {
      const convBtn = document.createElement('button');
      convBtn.type = 'button';
      convBtn.className = 'btn btn-success';
      convBtn.textContent = 'Convert to Client';
      convBtn.addEventListener('click', () => convertLead(lead.id));
      actions.appendChild(convBtn);
    }
    if (idx >= 0) {
      const lostBtn = document.createElement('button');
      lostBtn.type = 'button';
      lostBtn.className = 'btn btn-danger';
      lostBtn.textContent = 'Mark Lost';
      lostBtn.addEventListener('click', () => moveLeadStatus(lead.id, 'LOST'));
      actions.appendChild(lostBtn);
    }

    const history = $('detail-history');
    history.textContent = '';
    for (const item of lead.history || []) {
      const li = document.createElement('li');
      const act = document.createElement('span');
      act.textContent = item.action;
      const dt = document.createElement('span');
      dt.className = 'muted';
      dt.textContent = formatDate(item.at);
      li.append(act, dt);
      history.appendChild(li);
    }

    $('modal-detail').classList.remove('hidden');
  }

  async function moveLeadStatus(id, status) {
    try {
      await api(`/leads/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      showToast(`Lead moved to ${status}`);
      await Promise.all([openLeadDetail(id), navigate(state.currentView)]);
    } catch (err) {
      $('detail-error').textContent = err.message;
      $('detail-error').classList.remove('hidden');
    }
  }

  async function convertLead(id) {
    try {
      await api(`/leads/${id}/convert`, { method: 'POST' });
      showToast('Lead converted to client!');
      await Promise.all([openLeadDetail(id), navigate(state.currentView)]);
    } catch (err) {
      $('detail-error').textContent = err.message;
      $('detail-error').classList.remove('hidden');
    }
  }

  function openNewLeadModal() {
    closeAllDropdowns();
    state.editingLeadId = null;
    $('modal-lead-title').textContent = 'New Lead';
    $('lead-form-submit').textContent = 'Create Lead';
    $('lead-form').reset();
    $('lead-form-error').classList.add('hidden');
    $('modal-lead').classList.remove('hidden');
  }

  function openEditLeadModal(lead) {
    closeAllDropdowns();
    state.editingLeadId = lead.id;
    $('modal-lead-title').textContent = `Edit ${lead.leadId}`;
    $('lead-form-submit').textContent = 'Save Changes';
    $('lead-form-error').classList.add('hidden');
    const f = $('lead-form');
    f.elements.clientName.value = lead.clientName || '';
    f.elements.phone.value = lead.phone || '';
    f.elements.companyName.value = lead.companyName || '';
    f.elements.email.value = lead.email || '';
    f.elements.source.value = lead.source || '';
    f.elements.service.value = lead.service || '';
    f.elements.expectedValue.value = lead.expectedValue ?? '';
    f.elements.location.value = lead.location || '';
    f.elements.followUpAt.value = toDatetimeLocal(lead.followUpAt);
    f.elements.remarks.value = lead.remarks || '';
    $('modal-lead').classList.remove('hidden');
  }

  function openNewUserModal() {
    closeAllDropdowns();
    $('user-form').reset();
    $('user-form-error').classList.add('hidden');
    $('user-form-success').classList.add('hidden');
    $('modal-user').classList.remove('hidden');
  }

  // Dropdown toggles
  document.querySelectorAll('.nav-trigger').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const target = $(btn.dataset.toggle);
      const wasHidden = target.classList.contains('hidden');
      closeAllDropdowns();
      if (wasHidden) target.classList.remove('hidden');
    });
  });

  document.addEventListener('click', closeAllDropdowns);

  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.view).catch((e) => showToast(e.message)));
  });

  document.querySelectorAll('[data-module-nav]').forEach((sel) => {
    sel.addEventListener('change', (e) => {
      const val = e.target.value;
      e.target.value = '';
      if (!val) return;
      if (val === 'action:open-new-lead') return openNewLeadModal();
      if (val === 'action:open-new-user') {
        if (!state.isAdmin) return showToast('Admin Portal (SUPER_ADMIN) only');
        return openNewUserModal();
      }
      navigate(val).catch((err) => showToast(err.message));
    });
  });

  document.querySelectorAll('[data-action="open-new-lead"]').forEach((btn) => {
    btn.addEventListener('click', openNewLeadModal);
  });
  document.querySelectorAll('[data-action="open-new-user"]').forEach((btn) => {
    btn.addEventListener('click', openNewUserModal);
  });

  $('btn-home').addEventListener('click', () => navigate('biz-overview'));
  $('btn-new-lead').addEventListener('click', openNewLeadModal);
  $('btn-leads-add').addEventListener('click', openNewLeadModal);
  $('btn-leads-excel').addEventListener('click', () => exportLeadsExcel(state.lastLeadsItems, 'agenvy-leads'));
  ['dash-stage', 'dash-service', 'dash-source'].forEach((id) => {
    $(id).addEventListener('change', refreshExecutiveCharts);
  });
  $('pie-dimension').addEventListener('change', (e) => {
    state.pieDimension = e.target.value;
    state.tickedKeys.clear();
    refreshExecutiveCharts();
  });
  $('btn-pie-show-all').addEventListener('click', () => {
    ['dash-stage', 'dash-service', 'dash-source'].forEach((id) => { $(id).value = ''; });
    state.tickedKeys.clear();
    refreshExecutiveCharts();
  });
  $('btn-export-top-excel').addEventListener('click', () => exportLeadsExcel(getFilteredPieItems(), 'agenvy-deals-dashboard'));
  $('btn-export-pie-excel').addEventListener('click', () => exportLeadsExcel(getFilteredPieItems(), 'agenvy-deals-dashboard'));
  $('btn-export-table-excel').addEventListener('click', () => exportLeadsExcel(getFilteredPieItems(), 'agenvy-deals-data'));
  $('btn-export-bottom-excel').addEventListener('click', () => exportLeadsExcel(getFilteredPieItems(), 'agenvy-deals-data'));
  $('btn-new-user').addEventListener('click', openNewUserModal);
  $('btn-refresh').addEventListener('click', () => navigate(state.currentView).catch((e) => showToast(e.message)));

  async function loadMe() {
    const me = await api('/auth/me');
    state.user = me;
    state.isAdmin = me.role === 'SUPER_ADMIN';
    state.perms = me.permissions || { business: true, portfolio: true, staff: true, leads: true, export: true, edit: state.isAdmin };
    $('current-user-label').textContent = state.isAdmin ? `${me.name} (Admin Portal)` : `${me.name} (${me.role})`;
    $('btn-new-user').classList.toggle('hidden', !state.isAdmin);
    document.querySelectorAll('[data-action="open-new-user"]').forEach((el) => {
      el.classList.toggle('hidden', !state.isAdmin);
    });
    const modMap = { business: state.perms.business, portfolio: state.perms.portfolio, staff: state.perms.staff, leads: state.perms.leads };
    document.querySelectorAll('.nav-dropdown').forEach((dd) => {
      const m = dd.dataset.module;
      if (m in modMap) dd.classList.toggle('hidden', !modMap[m]);
    });
    const canExport = state.isAdmin || state.perms.export !== false;
    ['btn-export-top-excel', 'btn-export-pie-excel', 'btn-export-table-excel', 'btn-leads-excel'].forEach((id) => {
      const el = $(id);
      if (el) el.classList.toggle('hidden', !canExport);
    });
  }

  $('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = $('login-error');
    errEl.classList.add('hidden');
    $('login-submit').disabled = true;
    try {
      const email = $('login-email').value.trim();
      const password = $('login-password').value;
      const data = await api('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }, false);
      saveTokens(data.accessToken, data.refreshToken);
      await loadMe();
      showApp();
      await navigate('biz-overview');
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    } finally {
      $('login-submit').disabled = false;
    }
  });

  $('btn-logout').addEventListener('click', async () => {
    try {
      if (state.accessToken) await api('/auth/logout', { method: 'POST' }, false);
    } catch (_) {
      // ignore
    } finally {
      saveTokens('', '');
      showLogin();
    }
  });

  $('filter-status').addEventListener('change', () => { state.page = 1; loadLeads(); });
  let searchTimer;
  $('filter-q').addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { state.page = 1; loadLeads(); }, 250);
  });
  $('btn-prev').addEventListener('click', () => { if (state.page > 1) { state.page--; loadLeads(); } });
  $('btn-next').addEventListener('click', () => { state.page++; loadLeads(); });

  document.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', () => $(el.dataset.close).classList.add('hidden'));
  });

  $('lead-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = $('lead-form-error');
    errEl.classList.add('hidden');
    const fd = new FormData(e.target);
    const payload = {
      clientName: fd.get('clientName').trim(),
      phone: fd.get('phone').trim(),
      source: fd.get('source').trim(),
      service: fd.get('service').trim(),
      expectedValue: Number(fd.get('expectedValue')),
    };
    for (const opt of ['companyName', 'email', 'location', 'remarks']) {
      const v = fd.get(opt).trim();
      if (v) payload[opt] = v;
    }
    const followUp = fd.get('followUpAt');
    if (followUp) payload.followUpAt = new Date(followUp).toISOString();

    try {
      if (state.editingLeadId) {
        await api(`/leads/${state.editingLeadId}`, { method: 'PATCH', body: JSON.stringify(payload) });
        showToast('Lead updated');
      } else {
        await api('/leads', { method: 'POST', body: JSON.stringify(payload) });
        showToast('Lead created');
      }
      $('modal-lead').classList.add('hidden');
      await navigate(state.currentView.startsWith('lead-') ? state.currentView : 'lead-all');
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  });

  $('user-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = $('user-form-error');
    const okEl = $('user-form-success');
    errEl.classList.add('hidden');
    okEl.classList.add('hidden');
    const fd = new FormData(e.target);
    const payload = {
      name: fd.get('name').trim(),
      email: fd.get('email').trim(),
      password: fd.get('password'),
      role: fd.get('role'),
    };
    try {
      const created = await api('/users', { method: 'POST', body: JSON.stringify(payload) });
      okEl.textContent = `Created ${created.email} (${created.role})`;
      okEl.classList.remove('hidden');
      e.target.reset();
      if (state.currentView === 'staff-directory') await renderModuleView('staff-directory');
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  });

  $('edit-user-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = $('edit-user-error');
    errEl.classList.add('hidden');
    const f = e.target;
    const payload = {
      name: f.elements.name.value.trim(),
      role: f.elements.role.value,
      active: f.elements.active.checked,
      permissions: {
        business: f.elements.perm_business.checked,
        portfolio: f.elements.perm_portfolio.checked,
        staff: f.elements.perm_staff.checked,
        leads: f.elements.perm_leads.checked,
        export: f.elements.perm_export.checked,
        edit: f.elements.perm_edit.checked,
      },
    };
    const pw = f.elements.password.value;
    if (pw) payload.password = pw;

    try {
      await api(`/users/${state.editingUserId}`, { method: 'PATCH', body: JSON.stringify(payload) });
      $('modal-edit-user').classList.add('hidden');
      showToast('Staff member & access updated');
      await renderModuleView('staff-directory');
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  });

  $('activity-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const note = e.target.elements.note.value.trim();
    if (!note || !state.activityTarget) return;
    const { type, key } = state.activityTarget;
    if (type === 'lead') {
      await api(`/leads/${key}/activity`, { method: 'POST', body: JSON.stringify({ action: note }) });
      $('modal-activity').classList.add('hidden');
      showToast('Lead activity added');
      await openLeadDetail(key);
      return;
    }
    const list = state.activitiesStore[key] || [];
    list.unshift({ note, by: state.user?.name || 'Admin', at: new Date().toISOString() });
    state.activitiesStore[key] = list;
    saveActivityStore(state.activitiesStore);
    $('modal-activity').classList.add('hidden');
    showToast('Activity added');
    await renderModuleView(key);
  });

  $('edit-client-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = $('edit-client-error');
    errEl.classList.add('hidden');
    const f = e.target;
    const payload = {
      name: f.elements.name.value.trim(),
      active: f.elements.active.checked,
    };
    try {
      await api(`/clients/${state.editingClientId}`, { method: 'PATCH', body: JSON.stringify(payload) });
      $('modal-edit-client').classList.add('hidden');
      showToast('Client / Project updated');
      await renderModuleView(state.currentView);
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  });

  $('edit-card-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const item = [f.elements.title.value.trim(), f.elements.desc.value.trim(), f.elements.tag.value.trim()];
    const { view, index } = state.editingCardRef;
    const list = state.cardsStore[view] || [];
    if (index === -1) list.push(item);
    else list[index] = item;
    state.cardsStore[view] = list;
    saveCardStore(state.cardsStore);
    $('modal-edit-card').classList.add('hidden');
    showToast('Saved changes');
    await renderModuleView(view);
  });

  // Boot
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
  if (state.accessToken) {
    loadMe()
      .then(() => {
        showApp();
        return navigate('biz-overview');
      })
      .catch(() => {
        saveTokens('', '');
        showLogin();
      });
  } else {
    showLogin();
  }
})();
