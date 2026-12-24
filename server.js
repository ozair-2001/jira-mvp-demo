// XStak "Get help" MVP: merchants raise Jira Service Management tickets
// from our own page, with no Atlassian sign-in.
// Zero dependencies. Needs Node 18+.  Run: node server.js
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// ---------- config ----------
loadEnv(path.join(__dirname, '.env'));
const PORT = Number(process.env.PORT || 3000);
const BASE = (process.env.JIRA_BASE_URL || '').replace(/\/+$/, '');
const EMAIL = process.env.JIRA_EMAIL || '';
const TOKEN = process.env.JIRA_API_TOKEN || '';
const LIVE = !!(BASE && EMAIL && TOKEN) && process.env.MODE !== 'mock';
const ROUTES = parseJson(process.env.ROUTES, {});
const PRIORITY_NAMES = parseJson(process.env.PRIORITY_NAMES, { P1: 'Highest', P2: 'High', P3: 'Medium' });
const SLA_MINUTES = parseJson(process.env.SLA_MINUTES, { P1: 30, P2: 240, P3: 1440 });
const PRIORITY_LABELS = { P1: 'Urgent (P1)', P2: 'High (P2)', P3: 'Normal (P3)' };
const CREATE_CUSTOMERS = process.env.CREATE_CUSTOMERS === 'true';
const DEMO_MERCHANTS = parseJson(process.env.DEMO_MERCHANTS, [
  { name: 'Ayesha Khan', email: 'ayesha@demo-fashion.example', stores: ['Demo Fashion', 'Demo Fashion Kids', 'Demo Fashion UAE'] },
  { name: 'Bilal Ahmed', email: 'bilal@demo-retail.example', stores: ['Demo Retail'] },
]).map((m) => ({ ...m, stores: m.stores || [m.store] }));
const DATA_FILE = path.join(__dirname, 'data', LIVE ? 'tickets.json' : 'mock-tickets.json');

// Impact question: "Is this stopping you from processing orders right now?" (BR-07, BR-14)
const IMPACTS = {
  down: { label: "Yes, I can't process any orders", hint: 'Orders are not coming in, or none can be booked or dispatched', short: 'All orders stopped', priority: 'P1' },
  some: { label: 'Some orders are affected', hint: 'Other orders are still moving', short: 'Some orders affected', priority: 'P2' },
  none: { label: 'No, orders are not affected', hint: 'A setting, a report, product data or a user account', short: 'Orders not affected', priority: 'P3' },
};
// The OMS menu, ticket areas and help articles live in oms.js.
const { PAGES, CATEGORIES, KB } = require('./oms');
// The client roadmap lives in roadmap.js, the invented demo tickets in sample-data.js.
const ROADMAP = require('./roadmap');
const { AGENTS, agentName, seed } = require('./sample-data');
const PLATFORM = 'OE'; // Jira project key, and the platform part of the ROUTES keys
const DEFAULT_TEAM = 'OMS engineering';
const FEATURE_TEAM = 'Product';
const FEATURE_KINDS = ['New feature', 'Change to something that exists', 'New integration'];
const ISSUE_STATUSES = ['Open', 'In progress', 'Waiting for customer', 'Resolved'];
const FEATURE_STATUSES = ['Under review', 'Coming soon', 'In development', 'Released', 'Not planned'];
// A feature request's status decides where it sits on the client roadmap. Other statuses are not shown there.
const STAGE_OF = { 'Coming soon': 'soon', 'In development': 'dev' };
const STAGES = { dev: 'In development', soon: 'Coming soon', hidden: 'Hidden from clients' };
const isFeature = (t) => t.type === 'feature';

// ---------- tiny store ----------
function readStore() {
  let s;
  try { s = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch { s = null; }
  if (s && s.roadmap) return s;
  if (!s) s = { tickets: LIVE ? [] : seed().map((t) => ({ ...t, priority: isFeature(t) ? null : priorityFor(t.category, t.impact) })) };
  s.roadmap = ROADMAP.ITEMS.map((x) => ({ ...x, voters: s.tickets.filter((t) => t.roadmap === x.id).map((t) => t.email) }));
  writeStore(s);
  return s;
}
function writeStore(s) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(s, null, 2));
}

// ---------- routing & priority ----------
function route(platform, category) {
  return ROUTES[`${platform}:${category}`] || ROUTES[platform] || ROUTES[`*:${category}`] || ROUTES.default || null;
}
const routeKey = (t) => (isFeature(t) ? 'feature' : t.category);
function priorityFor(category, impact) {
  const kind = (CATEGORIES.find((c) => c.id === category) || {}).kind;
  if (kind === 'question') return 'P3';
  return (IMPACTS[impact] || IMPACTS.none).priority;
}
function replyBy(created, priority) {
  return new Date(new Date(created).getTime() + (SLA_MINUTES[priority] || 1440) * 60000).toISOString();
}
const slaText = (p) => { const m = SLA_MINUTES[p]; return m < 60 ? `${m} minutes` : m < 1440 ? `${m / 60} hours` : `${m / 1440} business day${m >= 2880 ? 's' : ''}`; };
function buildDescription(t) {
  if (isFeature(t)) return [t.description, '', '----', `Type: ${t.featureKind}`, `Brand: ${t.store}`, `Area: ${catLabel(t.category)}`, `OMS page: ${t.page || 'Not sure'}`,
    'Raised from: Request a feature in the OMS'].join('\n');
  return [
    t.description,
    '',
    '----',
    `Brand: ${t.store}`,
    `Area: ${catLabel(t.category)}`,
    `OMS page: ${t.page || 'Not sure'}`,
    `Impact: ${(IMPACTS[t.impact] || {}).label || '-'}`,
    `Order IDs: ${t.orderIds || '-'}`,
    'Raised from: Get help in the OMS',
    `Priority (set automatically from impact): ${PRIORITY_LABELS[t.priority]}`,
    `First reply due: ${new Date(replyBy(t.created, t.priority)).toUTCString()}`,
  ].join('\n');
}
function teamFor(t) {
  if (isFeature(t)) return FEATURE_TEAM;
  const c = CATEGORIES.find((x) => x.id === t.category) || {};
  return c.team || DEFAULT_TEAM;
}
const catLabel = (id) => (CATEGORIES.find((c) => c.id === id) || { label: id }).label;

// ---------- Jira client ----------
async function jira(method, p, body, extraHeaders = {}) {
  const headers = {
    Authorization: 'Basic ' + Buffer.from(`${EMAIL}:${TOKEN}`).toString('base64'),
    Accept: 'application/json',
    ...extraHeaders,
  };
  let payload = body;
  if (body && !(body instanceof FormData)) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(BASE + p, { method, headers, body: payload });
    if (res.status === 429) {
      const wait = Number(res.headers.get('retry-after') || 2) * 1000 * (0.7 + Math.random() * 0.6);
      await new Promise((r) => setTimeout(r, wait));
      continue;
    }
    const text = await res.text();
    let data; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!res.ok) {
      const msg = (data && (data.errorMessage || (data.errorMessages || []).join('; ') || JSON.stringify(data.errors || data))) || res.statusText;
      const err = new Error(`Jira ${method} ${p} → ${res.status}: ${msg}`);
      err.status = res.status; err.data = data; throw err;
    }
    return data;
  }
  throw new Error('Jira rate limit: gave up after 4 tries');
}

async function ensureCustomer(serviceDeskId, email, name) {
  // Needs Jira admin rights on the calling account. Best effort.
  try { await jira('POST', '/rest/servicedeskapi/customer', { email, displayName: name }); } catch (e) { if (e.status !== 400) throw e; }
  const users = await jira('GET', `/rest/api/3/user/search?query=${encodeURIComponent(email)}`);
  const id = users && users[0] && users[0].accountId;
  if (id) await jira('POST', `/rest/servicedeskapi/servicedesk/${serviceDeskId}/customer`, { accountIds: [id] });
}

async function liveCreate(t, files) {
  const r = route(t.platform, routeKey(t));
  if (!r) throw new Error('No route configured. Set ROUTES in .env (run: node server.js --discover).');
  const body = {
    serviceDeskId: String(r.serviceDeskId),
    requestTypeId: String(r.requestTypeId),
    raiseOnBehalfOf: t.email,
    requestFieldValues: { summary: t.summary, description: buildDescription(t) },
  };
  let created;
  try {
    created = await jira('POST', '/rest/servicedeskapi/request', body);
  } catch (e) {
    const looksLikeUnknownCustomer = e.status === 400 && /raiseOnBehalfOf|customer|user/i.test(e.message);
    if (looksLikeUnknownCustomer && CREATE_CUSTOMERS) {
      await ensureCustomer(r.serviceDeskId, t.email, t.name);
      created = await jira('POST', '/rest/servicedeskapi/request', body);
    } else if (looksLikeUnknownCustomer) {
      throw new Error(`${t.email} is not a customer of this service desk yet. Add them in JSM (Customers) or set CREATE_CUSTOMERS=true with an admin account. (${e.message})`);
    } else throw e;
  }
  const key = created.issueKey;
  const warnings = [];
  // Priority from impact (the merchant never picks it). Best effort: the field may not be editable.
  if (t.priority) try { await jira('PUT', `/rest/api/3/issue/${key}`, { fields: { priority: { name: PRIORITY_NAMES[t.priority] } } }); }
  catch (e) { warnings.push('Priority not set in Jira: ' + e.message); }
  // Attachments
  if (files.length) {
    try {
      const fd = new FormData();
      for (const f of files) fd.append('file', new Blob([Buffer.from(f.data, 'base64')], { type: f.type || 'application/octet-stream' }), f.name);
      const tmp = await jira('POST', `/rest/servicedeskapi/servicedesk/${r.serviceDeskId}/attachTemporaryFile`, fd, { 'X-Atlassian-Token': 'no-check' });
      const ids = tmp.temporaryAttachments.map((a) => a.temporaryAttachmentId);
      await jira('POST', `/rest/servicedeskapi/request/${key}/attachment`, { temporaryAttachmentIds: ids, public: true });
    } catch (e) { warnings.push('Attachment failed: ' + e.message); }
  }
  return { key, status: created.currentStatus && created.currentStatus.status, link: created._links && created._links.web, warnings };
}

const PORTAL_REPLY = /^(.*?) \([^)]*\) replied via XStak portal:\s*/;
async function liveDetail(key) {
  const [req, comments] = await Promise.all([
    jira('GET', `/rest/servicedeskapi/request/${key}`),
    jira('GET', `/rest/servicedeskapi/request/${key}/comment?public=true&internal=false&limit=100`),
  ]);
  return {
    status: req.currentStatus && req.currentStatus.status,
    link: req._links && req._links.web,
    comments: (comments.values || []).map((c) => ({
      author: (PORTAL_REPLY.exec(c.body || '') || [])[1] || (c.author && c.author.displayName),
      fromSupport: !PORTAL_REPLY.test(c.body || '') && !(c.author && c.author.emailAddress && c.author.emailAddress === req.reporter?.emailAddress),
      body: (c.body || '').replace(PORTAL_REPLY, ''),
      created: c.created && c.created.iso8601,
    })),
  };
}

// ---------- demo tickets ----------
const statusOf = (t) => t.status || (isFeature(t) ? 'Under review' : 'Open');
const commentsOf = (t) => [...(t.comments || [])].sort((a, b) => a.created.localeCompare(b.created));
const repliedAt = (t) => (commentsOf(t).find((c) => c.fromSupport) || {}).created || null;
function nextKey(tickets, prefix, first) {
  const used = tickets.filter((t) => t.key.startsWith(prefix + '-')).map((t) => Number(t.key.slice(prefix.length + 1)));
  return `${prefix}-${Math.max(first - 1, ...used) + 1}`;
}

// ---------- roadmap ----------
const clientItem = (x, me) => ({ id: x.id, stage: x.stage, title: x.title, desc: x.desc, area: catLabel(x.area), votes: x.votes, voted: x.voters.includes(me.email) });
// Keeps a roadmap item in step with the feature request it came from.
function followStatus(s, t) {
  const item = s.roadmap.find((x) => x.id === t.roadmap);
  if (item) item.stage = STAGE_OF[t.status] || 'hidden';
}

// ---------- team dashboard (demo data only) ----------
function teamTicket(s, t) {
  const item = s.roadmap.find((x) => x.id === t.roadmap);
  const replied = repliedAt(t);
  const due = isFeature(t) ? null : replyBy(t.created, t.priority);
  return { key: t.key, type: t.type || 'issue', summary: t.summary, name: t.name, email: t.email, store: t.store, page: t.page, areaId: t.category, area: catLabel(t.category),
    impact: (IMPACTS[t.impact] || {}).short, priority: t.priority, priorityLabel: PRIORITY_LABELS[t.priority], status: statusOf(t), assignee: t.assignee || '', team: teamFor(t),
    created: t.created, replyBy: due, repliedAt: replied, overdue: !!due && !replied && statusOf(t) !== 'Resolved' && new Date(due) < new Date(),
    featureKind: t.featureKind, votes: isFeature(t) ? (item ? item.votes : 1) : undefined, roadmap: item ? { id: item.id, title: item.title, desc: item.desc, stage: item.stage } : null };
}
const teamItem = (s, x) => ({ id: x.id, stage: x.stage, title: x.title, desc: x.desc, areaId: x.area, area: catLabel(x.area), votes: x.votes, from: (s.tickets.find((t) => t.roadmap === x.id) || {}).key || null });

async function teamApi(req, res, p) {
  const s = readStore();
  const text = (v, max) => String(v || '').trim().slice(0, max);
  if (p === '/api/team/board' && req.method === 'GET') {
    return json(res, 200, { me: AGENTS[0], agents: AGENTS, sample: ROADMAP.SAMPLE, issueStatuses: ISSUE_STATUSES, featureStatuses: FEATURE_STATUSES, stages: STAGES,
      areas: CATEGORIES.map(({ id, label }) => ({ id, label })), tickets: s.tickets.map((t) => teamTicket(s, t)).sort((a, b) => b.created.localeCompare(a.created)), roadmap: s.roadmap.map((x) => teamItem(s, x)) });
  }
  const m = /^\/api\/team\/tickets\/([A-Z]+-\d+)(\/comments|\/roadmap)?$/.exec(p);
  if (m) {
    const t = s.tickets.find((x) => x.key === m[1]);
    if (!t) return json(res, 404, { error: 'Not found' });
    if (!m[2] && req.method === 'GET') return json(res, 200, { ...teamTicket(s, t), description: t.description, orderIds: t.orderIds, attachments: t.attachments || [], comments: commentsOf(t) });
    if (req.method !== 'POST') return json(res, 404, { error: 'Not found' });
    const b = await body(req);
    if (!m[2]) {
      if (b.status !== undefined) {
        if (!(isFeature(t) ? FEATURE_STATUSES : ISSUE_STATUSES).includes(b.status)) return json(res, 400, { error: 'Unknown status' });
        t.status = b.status; followStatus(s, t);
      }
      if (b.assignee !== undefined) t.assignee = AGENTS.includes(b.assignee) ? b.assignee : '';
    } else if (m[2] === '/comments') {
      const reply = text(b.text, 5000);
      if (!reply) return json(res, 400, { error: 'Write a reply first.' });
      t.comments = [...(t.comments || []), { author: agentName(AGENTS[0]), fromSupport: true, body: reply, created: new Date().toISOString() }];
      if (!t.assignee) t.assignee = AGENTS[0];
      if (statusOf(t) === 'Open') t.status = 'In progress';
    } else {
      const title = text(b.title, 80), desc = text(b.desc, 200);
      if (!isFeature(t)) return json(res, 400, { error: 'Only feature requests can go on the roadmap.' });
      if (!STAGE_OF[statusOf(t)]) return json(res, 400, { error: 'Set the status to Coming soon or In development first.' });
      if (!title || !desc) return json(res, 400, { error: 'Add a title and a one-line description.' });
      let item = s.roadmap.find((x) => x.id === t.roadmap);
      if (!item) { item = { id: t.key.toLowerCase(), area: t.category, votes: 1, voters: [t.email] }; s.roadmap.push(item); t.roadmap = item.id; }
      Object.assign(item, { title, desc }); followStatus(s, t);
    }
    writeStore(s);
    return json(res, 200, teamTicket(s, t));
  }
  const r = /^\/api\/team\/roadmap(?:\/([a-z0-9-]+))?$/.exec(p);
  if (r && req.method === 'POST') {
    const b = await body(req);
    let item = r[1] && s.roadmap.find((x) => x.id === r[1]);
    if (r[1] && !item) return json(res, 404, { error: 'Not found' });
    const title = text(b.title, 80), desc = text(b.desc, 200);
    if (!title || !desc) return json(res, 400, { error: 'Add a title and a one-line description.' });
    if (!STAGES[b.stage] || !CATEGORIES.some((c) => c.id === b.area)) return json(res, 400, { error: 'Pick a stage and an area.' });
    if (!item) { item = { id: 'item-' + crypto.randomBytes(4).toString('hex'), votes: 0, voters: [] }; s.roadmap.push(item); }
    Object.assign(item, { title, desc, area: b.area });
    // An item that came from a feature request takes its stage from that request.
    if (!s.tickets.some((t) => t.roadmap === item.id)) item.stage = b.stage;
    writeStore(s);
    return json(res, 200, teamItem(s, item));
  }
  return json(res, 404, { error: 'Not found' });
}

// ---------- session (simulates the OMS login) ----------
const sessions = new Map();
function session(req) {
  const m = /sid=([a-f0-9]+)/.exec(req.headers.cookie || '');
  // Demo data needs no sign-in: everyone is the first demo merchant.
  return (m && sessions.get(m[1])) || (LIVE ? null : DEMO_MERCHANTS[0]);
}

// ---------- http ----------
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;
    if (p === '/api/config' && req.method === 'GET') {
      return json(res, 200, { mode: LIVE ? 'live' : 'mock', site: LIVE ? BASE : null, merchants: DEMO_MERCHANTS.map(({ name, email, stores }) => ({ name, email, stores })),
        me: session(req) || null, omsPages: PAGES, defaultTeam: DEFAULT_TEAM,
        categories: CATEGORIES, impacts: IMPACTS, featureKinds: FEATURE_KINDS, featureTeam: FEATURE_TEAM, featureStatuses: FEATURE_STATUSES, sampleRoadmap: ROADMAP.SAMPLE,
        sla: Object.fromEntries(Object.keys(SLA_MINUTES).map((k) => [k, slaText(k)])), priorityLabels: PRIORITY_LABELS });
    }
    if (p === '/api/login' && req.method === 'POST') {
      const { email } = await body(req);
      const m = DEMO_MERCHANTS.find((x) => x.email === email);
      if (!m) return json(res, 400, { error: 'Unknown demo merchant' });
      const sid = crypto.randomBytes(16).toString('hex');
      sessions.set(sid, m);
      res.setHeader('Set-Cookie', `sid=${sid}; HttpOnly; SameSite=Lax; Path=/`);
      return json(res, 200, { me: m });
    }
    if (p === '/api/logout' && req.method === 'POST') {
      res.setHeader('Set-Cookie', 'sid=; Max-Age=0; Path=/');
      return json(res, 200, {});
    }
    if (p === '/api/kb' && req.method === 'GET') {
      const q = (url.searchParams.get('q') || '').toLowerCase();
      const score = (a) => a.words.filter((w) => q.includes(w)).length;
      const hits = q.length < 3 ? [] : KB.filter((a) => score(a) > 0).sort((a, b) => score(b) - score(a)).slice(0, 3);
      return json(res, 200, { articles: hits.map(({ title, steps }) => ({ title, steps })) });
    }
    if (p.startsWith('/api/team/')) {
      // No sign-in here, so this only ever serves the invented demo tickets.
      if (LIVE) return json(res, 404, { error: 'The team dashboard is part of the demo. With real Jira, use Jira.' });
      return await teamApi(req, res, p);
    }
    if (p.startsWith('/api/') && p !== '/api/kb') {
      const me = session(req);
      if (!me) return json(res, 401, { error: 'Not signed in' });
      // Identity always comes from the session, never from the form.
      if (p === '/api/tickets' && req.method === 'POST') {
        const b = await body(req);
        const cat = CATEGORIES.find((c) => c.id === b.category);
        const feature = b.type === 'feature';
        if (!cat || !String(b.summary || '').trim() ) return json(res, 400, { error: feature ? 'Please tell us what you would like to do.' : 'Please tell us what is going on.' });
        if (feature && !FEATURE_KINDS.includes(b.featureKind)) return json(res, 400, { error: 'Please pick the type of request.' });
        if (!feature && cat.kind === 'problem' && !IMPACTS[b.impact]) return json(res, 400, { error: 'Tell us whether this is stopping you from processing orders.' });
        // The brand must be one of the signed-in merchant's own brands.
        const store = me.stores.includes(b.store) ? b.store : me.stores[0];
        const t = { type: feature ? 'feature' : 'issue', name: me.name, email: me.email, store, platform: PLATFORM, category: b.category,
          impact: !feature && cat.kind === 'problem' ? b.impact : null, summary: String(b.summary).trim().slice(0, 250), description: String(b.description || '').trim() || '(No extra details given)',
          orderIds: b.orderIds || '', page: String(b.page || '').slice(0, 100), created: new Date().toISOString() };
        if (feature) t.featureKind = b.featureKind;
        t.priority = feature ? null : priorityFor(t.category, t.impact);
        t.route = route(t.platform, routeKey(t));
        const files = Array.isArray(b.files) ? b.files.slice(0, 5) : [];
        let result;
        if (LIVE) result = await liveCreate(t, files);
        else {
          const { tickets } = readStore();
          t.status = feature ? 'Under review' : 'Open';
          result = { key: feature ? nextKey(tickets, 'FR', 101) : nextKey(tickets, PLATFORM, 1201), status: t.status, warnings: [] };
          t.attachments = files.map((f) => f.name);
        }
        t.key = result.key; t.link = result.link || null;
        const s = readStore(); s.tickets.push(t); writeStore(s);
        console.log(`[ticket] ${t.key} ${t.priority || 'feature'} ${t.platform}/${t.category} for ${t.email}${LIVE ? '' : ' (mock)'}`);
        for (const w of result.warnings || []) console.warn(`[warn] ${t.key}: ${w}`);
        if (feature) return json(res, 201, { key: t.key, type: 'feature', summary: t.summary, team: teamFor(t), status: result.status, link: t.link, mode: LIVE ? 'live' : 'mock' });
        return json(res, 201, { key: t.key, priority: t.priority, priorityLabel: PRIORITY_LABELS[t.priority], impact: (IMPACTS[t.impact] || {}).short || catLabel(t.category),
          replyBy: replyBy(t.created, t.priority), sla: slaText(t.priority), team: teamFor(t), email: me.email, status: result.status, link: t.link, mode: LIVE ? 'live' : 'mock' });
      }
      if (p === '/api/tickets' && req.method === 'GET') {
        const mine = readStore().tickets.filter((t) => t.email === me.email).sort((a, b) => b.created.localeCompare(a.created));
        const list = await Promise.all(mine.map(async (t) => {
          let status = statusOf(t);
          if (LIVE) { try { status = (await jira('GET', `/rest/servicedeskapi/request/${t.key}/status?limit=1`)).values?.[0]?.status || 'Open'; } catch { status = 'Unknown'; } }
          return { key: t.key, type: t.type || 'issue', summary: t.summary, priority: t.priority, page: t.page, category: catLabel(t.category), store: t.store, created: t.created, replyBy: isFeature(t) ? null : replyBy(t.created, t.priority), status };
        }));
        return json(res, 200, { tickets: list });
      }
      const m = /^\/api\/tickets\/([A-Z0-9]+-\d+)(\/comments)?$/.exec(p);
      if (m) {
        const s = readStore();
        const t = s.tickets.find((x) => x.key === m[1] && x.email === me.email);
        if (!t) return json(res, 404, { error: 'Not found' });
        if (!m[2] && req.method === 'GET') {
          const base = { key: t.key, type: t.type || 'issue', featureKind: t.featureKind, summary: t.summary, description: t.description, orderIds: t.orderIds, priority: t.priority, priorityLabel: PRIORITY_LABELS[t.priority],
            replyBy: isFeature(t) ? null : replyBy(t.created, t.priority), team: teamFor(t), page: t.page, category: catLabel(t.category), store: t.store, created: t.created,
            impact: (IMPACTS[t.impact] || {}).short };
          if (LIVE) return json(res, 200, { ...base, ...(await liveDetail(t.key)) });
          return json(res, 200, { ...base, status: statusOf(t), repliedAt: repliedAt(t), onRoadmap: s.roadmap.some((x) => x.id === t.roadmap && x.stage !== 'hidden'), comments: commentsOf(t), attachments: t.attachments || [] });
        }
        if (m[2] && req.method === 'POST') {
          const { text } = await body(req);
          if (!text) return json(res, 400, { error: 'Empty reply' });
          if (LIVE) {
            // The API has no on-behalf-of for comments, so name the merchant in the text.
            await jira('POST', `/rest/servicedeskapi/request/${t.key}/comment`, { body: `${me.name} (${me.email}) replied via XStak portal:\n\n${text}`, public: true });
          } else {
            t.comments = t.comments || [];
            t.comments.push({ author: me.name, fromSupport: false, body: text, created: new Date().toISOString() });
            if (t.status === 'Waiting for customer') t.status = 'In progress';
            if (t.status === 'Resolved') t.status = 'Open';
            writeStore(s);
          }
          return json(res, 201, {});
        }
      }
      if (p === '/api/roadmap' && req.method === 'GET') {
        return json(res, 200, { sample: ROADMAP.SAMPLE, items: readStore().roadmap.filter((x) => x.stage !== 'hidden').map((x) => clientItem(x, me)).sort((a, b) => b.votes - a.votes) });
      }
      const v = /^\/api\/roadmap\/([a-z0-9-]+)\/vote$/.exec(p);
      if (v && req.method === 'POST') {
        // One vote per account; voting again takes it back.
        const s = readStore();
        const item = s.roadmap.find((x) => x.id === v[1] && x.stage !== 'hidden');
        if (!item) return json(res, 404, { error: 'Not found' });
        const had = item.voters.includes(me.email);
        item.voters = had ? item.voters.filter((e) => e !== me.email) : [...item.voters, me.email];
        item.votes = Math.max(0, item.votes + (had ? -1 : 1));
        writeStore(s);
        return json(res, 200, clientItem(item, me));
      }
      return json(res, 404, { error: 'Not found' });
    }
    // The team dashboard has its own address and is not linked from the client side.
    if (['/team', '/team/', '/team.html', '/agent.html'].includes(p)) {
      if (LIVE || p !== '/team') { res.writeHead(302, { Location: LIVE ? '/' : '/team' }); return res.end(); }
      return serveStatic('/team.html', res);
    }
    // Links to the pages of the full demo now open the dashboard.
    if (['/oe.html', '/help.html'].includes(p)) { res.writeHead(302, { Location: '/' }); return res.end(); }
    return serveStatic(p, res);
  } catch (e) {
    console.error('[error]', e.message);
    return json(res, e.status && e.status < 500 ? 400 : 500, { error: e.message });
  }
});

// ---------- helpers ----------
function json(res, code, obj) { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); }
function body(req) {
  return new Promise((resolve, reject) => {
    let d = ''; req.on('data', (c) => { d += c; if (d.length > 30e6) req.destroy(); });
    req.on('end', () => { try { resolve(d ? JSON.parse(d) : {}); } catch (e) { reject(e); } });
  });
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
function serveStatic(p, res) {
  const pub = path.join(__dirname, 'public');
  const file = path.normalize(path.join(pub, p === '/' ? 'index.html' : p));
  if (!file.startsWith(pub) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}
function parseJson(s, d) { if (!s) return d; try { return JSON.parse(s); } catch { console.warn('Bad JSON in .env value:', s); return d; } }
function loadEnv(f) {
  if (!fs.existsSync(f)) return;
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}

// ---------- discover helper: lists service desks, request types and fields ----------
async function discover() {
  if (!LIVE) { console.log('Set JIRA_BASE_URL, JIRA_EMAIL and JIRA_API_TOKEN in .env first.'); return; }
  const desks = await jira('GET', '/rest/servicedeskapi/servicedesk?limit=50');
  for (const d of desks.values) {
    console.log(`\nService desk ${d.id}: ${d.projectName} (${d.projectKey})`);
    const types = await jira('GET', `/rest/servicedeskapi/servicedesk/${d.id}/requesttype?limit=50`);
    for (const t of types.values) {
      const f = await jira('GET', `/rest/servicedeskapi/servicedesk/${d.id}/requesttype/${t.id}/field`);
      const fields = f.requestTypeFields.map((x) => `${x.fieldId}${x.required ? '*' : ''}`).join(', ');
      console.log(`  request type ${t.id}: ${t.name}   fields: ${fields}`);
    }
  }
  console.log('\nPut the ids you want into ROUTES in .env, e.g. {"OE":{"serviceDeskId":"1","requestTypeId":"10"},"default":{...}}');
}

if (process.argv.includes('--discover')) discover().catch((e) => { console.error(e.message); process.exit(1); });
else server.listen(PORT, () => {
  console.log(`XStak Get help MVP on http://localhost:${PORT}  (${LIVE ? 'LIVE → ' + BASE : 'MOCK mode: no Jira calls'})`);
});
