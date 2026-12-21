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
const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || 'support@xstak.com';
const DEMO_MERCHANTS = parseJson(process.env.DEMO_MERCHANTS, [
  { name: 'Ayesha Khan', email: 'ayesha@mariab-demo.com', stores: ['MariaB – Online Store (PK)', 'MariaB – Dolmen Mall POS', 'MariaB – UAE Store'] },
  { name: 'Bilal Ahmed', email: 'bilal@demo-retail.com', stores: ['Demo Retail – Lahore'] },
]).map((m) => ({ ...m, stores: m.stores || [m.store] }));
const DATA_FILE = path.join(__dirname, 'data', LIVE ? 'tickets.json' : 'mock-tickets.json');

// Impact question: "Is this stopping you from taking orders right now?" (BR-07, BR-14)
const IMPACTS = {
  down: { label: 'Yes, my store or checkout is down', hint: 'No customer can place an order', short: 'Store or checkout down', priority: 'P1' },
  some: { label: 'Some orders or customers are affected', hint: 'Things work, but not for everyone', short: 'Some orders affected', priority: 'P2' },
  none: { label: "No, it's not blocking sales", hint: 'A question, a setting or something cosmetic', short: 'Not blocking sales', priority: 'P3' },
};
// "Where is it happening?" (BR-06). key = Jira project used for routing in mock mode.
const PLATFORMS = [
  { id: 'OE', label: 'OmniChannel Engine (OE)', key: 'OE', team: 'OE engineering' },
  { id: 'XPay', label: 'XPay', key: 'XPAY', team: 'XPay team' },
  { id: 'Shopdesk', label: 'Shopdesk / POS', key: 'SD', team: 'Shopdesk team' },
  { id: 'OmniRetain', label: 'OmniRetain (LMS)', key: 'OR', team: 'OmniRetain team' },
  { id: 'NotSure', label: 'Not sure', key: 'HELP', team: 'Support triage' },
];
// Problem tiles (BR-11) and request types (BR-12). kind: problem | urgent | question | feature
const CATEGORIES = [
  { id: 'urgent', kind: 'urgent', label: 'Store or checkout down', desc: 'Urgent: skip the queue', platform: 'OE' },
  { id: 'orders', kind: 'problem', label: 'Orders & fulfilment', desc: 'Orders not syncing, wrong status, shipping or courier issues', platform: 'OE' },
  { id: 'payments', kind: 'problem', label: 'Payments & XPay', desc: 'Failed payments, refunds, settlements, payment methods', platform: 'XPay' },
  { id: 'store', kind: 'problem', label: 'Store & website', desc: 'Pages, products, catalogue, Shopdesk and POS', platform: 'Shopdesk' },
  { id: 'customers', kind: 'problem', label: 'Customers & loyalty', desc: 'Loyalty points, campaigns, OmniRetain', platform: 'OmniRetain' },
  { id: 'access', kind: 'problem', label: 'Access & users', desc: 'Log-in problems, adding staff, roles and permissions', platform: 'NotSure', team: 'Support triage' },
  { id: 'billing', kind: 'problem', label: 'Billing & account', desc: 'Invoices, plan and transaction charges', platform: 'NotSure', team: 'Finance' },
  { id: 'question', kind: 'question', label: 'Ask a question', desc: 'How do I set something up?', platform: 'NotSure' },
  { id: 'feature', kind: 'feature', label: 'Request a feature or change', desc: 'Share an idea', platform: 'OE' },
];
const KB = [
  { title: "Why aren't my website orders syncing to OE?", words: ['order', 'sync', 'syncing', 'website', 'shopify', 'missing', 'daraz'] },
  { title: "Reconnecting your store's sales channel", words: ['sync', 'channel', 'connect', 'shopify', 'daraz', 'marketplace'] },
  { title: 'Checking order status history', words: ['order', 'status', 'history', 'fulfil', 'shipping', 'courier'] },
  { title: 'Card payment shows "payment failed" at checkout', words: ['checkout', 'payment', 'card', 'failed', 'xpay', 'declined'] },
  { title: 'How refunds and settlements work in XPay', words: ['refund', 'settlement', 'payout', 'xpay'] },
  { title: 'Add a team member to your OE dashboard', words: ['user', 'staff', 'access', 'add', 'invite', 'team', 'member', 'role', 'permission'] },
  { title: "Reset a staff member's password", words: ['login', 'log-in', 'password', 'reset', 'locked', 'sign'] },
  { title: 'Updating stock levels in bulk', words: ['stock', 'inventory', 'bulk', 'product', 'catalogue'] },
  { title: 'Understanding your monthly invoice', words: ['invoice', 'billing', 'charge', 'bill', 'plan'] },
  { title: 'Setting up loyalty points in OmniRetain', words: ['loyalty', 'points', 'campaign', 'omniretain', 'customer'] },
];
const POPULAR = ['Orders not syncing', 'Payment failed', 'Add a team member'];

// ---------- tiny store ----------
function readStore() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch { return { tickets: [] }; }
}
function writeStore(s) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(s, null, 2));
}

// ---------- routing & priority ----------
function route(platform, category) {
  return ROUTES[`${platform}:${category}`] || ROUTES[platform] || ROUTES[`*:${category}`] || ROUTES.default || null;
}
function priorityFor(category, impact) {
  const kind = (CATEGORIES.find((c) => c.id === category) || {}).kind;
  if (kind === 'urgent') return 'P1';
  if (kind === 'question' || kind === 'feature') return 'P3';
  return (IMPACTS[impact] || IMPACTS.none).priority;
}
function replyBy(created, priority) {
  return new Date(new Date(created).getTime() + (SLA_MINUTES[priority] || 1440) * 60000).toISOString();
}
const slaText = (p) => { const m = SLA_MINUTES[p]; return m < 60 ? `${m} minutes` : m < 1440 ? `${m / 60} hours` : `${m / 1440} business day${m >= 2880 ? 's' : ''}`; };
const platLabel = (id) => (PLATFORMS.find((x) => x.id === id) || { label: id }).label;
function buildDescription(t) {
  return [
    t.description,
    '',
    '----',
    `Store: ${t.store}`,
    `Platform: ${platLabel(t.platform)}`,
    `Request type: ${catLabel(t.category)}`,
    `Impact: ${(IMPACTS[t.impact] || {}).label || '-'}`,
    `Order IDs / page link: ${t.orderIds || '-'}`,
    `Raised from: ${t.page || 'XStak Get help portal'}`,
    `Priority (set automatically from impact): ${PRIORITY_LABELS[t.priority]}`,
    `First reply due: ${new Date(replyBy(t.created, t.priority)).toUTCString()}`,
  ].join('\n');
}
function teamFor(t) {
  const c = CATEGORIES.find((x) => x.id === t.category) || {};
  return c.team || (PLATFORMS.find((x) => x.id === t.platform) || {}).team || 'Support triage';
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
  const r = route(t.platform, t.category);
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
  try { await jira('PUT', `/rest/api/3/issue/${key}`, { fields: { priority: { name: PRIORITY_NAMES[t.priority] } } }); }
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

// ---------- mock Jira ----------
function mockStatus(t) {
  const mins = (Date.now() - new Date(t.created).getTime()) / 60000;
  if (t.status) return t.status;
  if (mins > 0.5) return 'In progress';
  return 'Open';
}
function mockComments(t) {
  const out = [...(t.comments || [])];
  const mins = (Date.now() - new Date(t.created).getTime()) / 60000;
  const agentReplied = out.some((c) => c.fromSupport);
  if (mins > 0.5 && !agentReplied && process.env.AUTO_REPLY === 'true') out.unshift({ author: 'Sara (XStak Support)', fromSupport: true, created: new Date(new Date(t.created).getTime() + 30000).toISOString(),
    body: `Hi ${t.name.split(' ')[0]}, thanks for the details on ${t.store}. We've picked this up and are checking ${platLabel(t.platform)} now.` });
  return out.sort((a, b) => a.created.localeCompare(b.created));
}

// ---------- session (simulates the OE login) ----------
const sessions = new Map();
function session(req) {
  const m = /sid=([a-f0-9]+)/.exec(req.headers.cookie || '');
  return m && sessions.get(m[1]);
}

// ---------- http ----------
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;
    if (p === '/api/config' && req.method === 'GET') {
      return json(res, 200, { mode: LIVE ? 'live' : 'mock', site: LIVE ? BASE : null, merchants: DEMO_MERCHANTS.map(({ name, email, stores }) => ({ name, email, stores })),
        me: session(req) || null, platforms: PLATFORMS, categories: CATEGORIES, impacts: IMPACTS, popular: POPULAR, supportEmail: SUPPORT_EMAIL,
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
      return json(res, 200, { articles: hits.map((a) => a.title) });
    }
    if (p.startsWith('/api/agent/')) {
      // Simulated Jira agent queue (mock mode only). In live mode agents use Jira itself.
      if (LIVE) return json(res, 400, { error: 'Live mode: use the Jira queue instead.' });
      const s = readStore();
      if (p === '/api/agent/tickets' && req.method === 'GET') {
        const rank = { P1: 0, P2: 1, P3: 2 };
        const list = s.tickets.map((t) => ({ key: t.key, summary: t.summary, priority: t.priority, platform: platLabel(t.platform), category: catLabel(t.category), replyBy: replyBy(t.created, t.priority),
          reporter: t.name, email: t.email, store: t.store, created: t.created, status: mockStatus(t), team: teamFor(t) }))
          .sort((a, b) => rank[a.priority] - rank[b.priority] || b.created.localeCompare(a.created));
        return json(res, 200, { tickets: list });
      }
      const am = /^\/api\/agent\/tickets\/([A-Z0-9]+-\d+)(\/comments|\/status)?$/.exec(p);
      const t = am && s.tickets.find((x) => x.key === am[1]);
      if (!t) return json(res, 404, { error: 'Not found' });
      if (!am[2] && req.method === 'GET') {
        return json(res, 200, { key: t.key, summary: t.summary, priority: t.priority, status: mockStatus(t), reporter: t.name, email: t.email, team: teamFor(t),
          created: t.created, description: buildDescription(t), attachments: t.attachments || [], comments: mockComments(t) });
      }
      const b = await body(req);
      if (am[2] === '/comments' && req.method === 'POST') {
        if (!b.text) return json(res, 400, { error: 'Empty reply' });
        t.comments = t.comments || [];
        t.comments.push({ author: (b.author || 'Sara') + ' (XStak Support)', fromSupport: true, body: b.text, created: new Date().toISOString() });
        if (!t.status || t.status === 'Open') t.status = 'Waiting for customer';
        writeStore(s); return json(res, 201, {});
      }
      if (am[2] === '/status' && req.method === 'POST') {
        t.status = String(b.status || 'Open'); writeStore(s); return json(res, 200, {});
      }
      return json(res, 404, { error: 'Not found' });
    }
    if (p.startsWith('/api/') && p !== '/api/kb') {
      const me = session(req);
      if (!me) return json(res, 401, { error: 'Not signed in' });
      // Identity always comes from the session, never from the form.
      if (p === '/api/tickets' && req.method === 'POST') {
        const b = await body(req);
        const cat = CATEGORIES.find((c) => c.id === b.category);
        if (!cat || !String(b.summary || '').trim() || !b.platform) return json(res, 400, { error: 'Please tell us what is going on.' });
        if (cat.kind === 'problem' && !IMPACTS[b.impact]) return json(res, 400, { error: 'Tell us whether this is stopping you from taking orders.' });
        // The store must be one of the signed-in merchant's own stores.
        const store = me.stores.includes(b.store) ? b.store : me.stores[0];
        const t = { name: me.name, email: me.email, store, platform: PLATFORMS.some((x) => x.id === b.platform) ? b.platform : 'NotSure', category: b.category,
          impact: cat.kind === 'urgent' ? 'down' : cat.kind === 'problem' ? b.impact : null, summary: String(b.summary).trim().slice(0, 250), description: String(b.description || '').trim() || '(No extra details given)',
          orderIds: b.orderIds || '', page: b.page || '', created: new Date().toISOString() };
        t.priority = priorityFor(t.category, t.impact);
        t.route = route(t.platform, t.category);
        const files = Array.isArray(b.files) ? b.files.slice(0, 5) : [];
        let result;
        if (LIVE) result = await liveCreate(t, files);
        else {
          const s0 = readStore();
          const pk = cat.team === 'Finance' ? 'BILL' : (PLATFORMS.find((x) => x.id === t.platform) || {}).key || 'HELP';
          result = { key: `${pk}-${1200 + s0.tickets.length + 1}`, status: 'Open', warnings: [] };
          t.attachments = files.map((f) => f.name);
        }
        t.key = result.key; t.link = result.link || null;
        const s = readStore(); s.tickets.push(t); writeStore(s);
        console.log(`[ticket] ${t.key} ${t.priority} ${t.platform}/${t.category} for ${t.email}${LIVE ? '' : ' (mock)'}`);
        for (const w of result.warnings || []) console.warn(`[warn] ${t.key}: ${w}`);
        return json(res, 201, { key: t.key, priority: t.priority, priorityLabel: PRIORITY_LABELS[t.priority], impact: (IMPACTS[t.impact] || {}).short || catLabel(t.category),
          replyBy: replyBy(t.created, t.priority), sla: slaText(t.priority), team: teamFor(t), email: me.email, status: result.status, link: t.link, mode: LIVE ? 'live' : 'mock' });
      }
      if (p === '/api/tickets' && req.method === 'GET') {
        const mine = readStore().tickets.filter((t) => t.email === me.email).reverse();
        const list = await Promise.all(mine.map(async (t) => {
          let status = mockStatus(t);
          if (LIVE) { try { status = (await jira('GET', `/rest/servicedeskapi/request/${t.key}/status?limit=1`)).values?.[0]?.status || 'Open'; } catch { status = 'Unknown'; } }
          return { key: t.key, summary: t.summary, priority: t.priority, platform: platLabel(t.platform), category: catLabel(t.category), store: t.store, created: t.created, replyBy: replyBy(t.created, t.priority), status };
        }));
        return json(res, 200, { tickets: list });
      }
      const m = /^\/api\/tickets\/([A-Z0-9]+-\d+)(\/comments)?$/.exec(p);
      if (m) {
        const s = readStore();
        const t = s.tickets.find((x) => x.key === m[1] && x.email === me.email);
        if (!t) return json(res, 404, { error: 'Not found' });
        if (!m[2] && req.method === 'GET') {
          const base = { key: t.key, summary: t.summary, description: t.description, orderIds: t.orderIds, priority: t.priority, priorityLabel: PRIORITY_LABELS[t.priority],
            replyBy: replyBy(t.created, t.priority), team: teamFor(t), platform: platLabel(t.platform), category: catLabel(t.category), store: t.store, created: t.created,
            impact: (IMPACTS[t.impact] || {}).short };
          if (LIVE) return json(res, 200, { ...base, ...(await liveDetail(t.key)) });
          return json(res, 200, { ...base, status: mockStatus(t), comments: mockComments(t), attachments: t.attachments || [] });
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
            if (t.status === 'Waiting for customer') t.status = 'Waiting for support';
            writeStore(s);
          }
          return json(res, 201, {});
        }
      }
      return json(res, 404, { error: 'Not found' });
    }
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
