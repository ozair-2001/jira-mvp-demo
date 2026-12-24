// Shared pieces used by the OMS demo page (index.html) and the team dashboard (team.html).
'use strict';
const UI = (() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  async function api(p, opt = {}) {
    const r = await fetch(p, { headers: { 'Content-Type': 'application/json' }, ...opt, body: opt.body && JSON.stringify(opt.body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || r.statusText);
    return d;
  }
  function when(iso) {
    const d = new Date(iso), now = new Date();
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate()), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diff = Math.round((day - today) / 864e5);
    const t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return diff === 0 ? `Today, ${t}` : diff === 1 ? `Tomorrow, ${t}` : diff === -1 ? `Yesterday, ${t}` : `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })}, ${t}`;
  }
  const stc = (s) => esc((s || '').split(' ')[0]);
  const isOpen = (s) => !/resolved|done|closed|released|not planned/i.test(s || '');
  const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  // ---- simulated sign-in (live mode only: stands in for the OMS login) ----
  function signIn(el, cfg, { title, note, onDone }) {
    el.innerHTML = `<div class="card signin"><h2>${esc(title)}</h2><div class="muted">${esc(note)}</div>
      ${cfg.merchants.map((m) => `<button class="who" data-e="${esc(m.email)}"><b>${esc(m.name)}</b><br>
        <span class="small muted">${esc(m.email)} · ${m.stores.length} brand${m.stores.length > 1 ? 's' : ''}</span></button>`).join('')}
      <p class="small muted" style="margin-top:16px"><span class="badge mode ${cfg.mode}">${cfg.mode === 'live' ? 'LIVE Jira' : 'Demo data: no Jira calls'}</span></p></div>`;
    $$('.who', el).forEach((b) => b.onclick = async () => { const r = await api('/api/login', { method: 'POST', body: { email: b.dataset.e } }); cfg.me = r.me; onDone(); });
  }

  // ---- knowledge base suggestions ----
  async function kb(q) { return (await api('/api/kb?q=' + encodeURIComponent(q || ''))).articles; }
  const kbLinks = (arts) => arts.map((a, i) => `<a href="#" data-kb="${i}">${esc(a.title)}</a>`).join('');
  function wireKb(el, arts) { $$('[data-kb]', el).forEach((a) => a.onclick = (e) => { e.preventDefault(); openArticle(arts[a.dataset.kb]); }); }
  function openArticle(a) {
    const d = document.createElement('dialog');
    d.className = 'article';
    d.innerHTML = `<h3>${esc(a.title)}</h3><ol>${a.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol><div class="actions"><button class="btn">Close</button></div>`;
    d.onclose = () => d.remove();
    d.onclick = (e) => { if (e.target === d || e.target.closest('button')) d.close(); };
    document.body.append(d); d.showModal();
  }

  // ---- where a feature request stands ----
  const FEATURE_STEPS = ['Under review', 'Coming soon', 'In development', 'Released'];
  function stepper(status) {
    if (status === 'Not planned') return '<div class="pnote" style="margin:16px 0">We are not planning this for now. See the reply below, and add more detail if things change.</div>';
    const at = FEATURE_STEPS.indexOf(status);
    return at < 0 ? '' : `<ol class="stepper">${FEATURE_STEPS.map((x, i) => `<li class="${i < at ? 'past' : i === at ? 'now' : ''}" ${i === at ? 'aria-current="step"' : ''}><span>${i < at ? '✓' : i + 1}</span>${x}</li>`).join('')}</ol>`;
  }

  // ---- confirmation (BR-17) ----
  function confirmation(el, r, { onView, onBack, backLabel, onRoadmap }) {
    if (r.type === 'feature') {
      el.innerHTML = `<div class="conf">
        <div class="head"><div class="tick">✓</div><div><h2>Thanks, we've got your idea</h2><div class="muted small">Feature request <b>${esc(r.key)}</b> · ${esc(r.summary)}</div></div></div>
        ${stepper(r.status)}
        <b>What happens next</b>
        <ol class="steps"><li><span>1</span>The ${esc(r.team)} team reads it, together with similar requests from other clients.</li>
          <li><span>2</span>If they need more detail, their question shows up under My requests.</li>
          <li><span>3</span>If it is planned, it moves to Coming soon and appears on the roadmap.</li></ol>
        <div class="actions"><button class="btn" id="c-view">View request</button><button class="btn ghost" id="c-road">See the roadmap</button><button class="btn ghost" id="c-back">${esc(backLabel)}</button></div></div>`;
      $('#c-view', el).onclick = () => onView(r.key); $('#c-road', el).onclick = onRoadmap; $('#c-back', el).onclick = onBack;
      return;
    }
    el.innerHTML = `<div class="conf">
      <div class="head"><div class="tick">✓</div><div><h2>We've got your request</h2>
        <div class="muted small">Ticket <b>${esc(r.key)}</b> · confirmation sent to ${esc(r.email)}</div></div></div>
      <div class="boxes"><div><span class="small muted">Priority</span><b class="${r.priority}">${esc(r.priorityLabel)}</b><span class="small muted">${esc(r.impact)}</span></div>
        <div><span class="small muted">First reply by</span><b>${esc(when(r.replyBy))}</b><span class="small muted">Within ${esc(r.sla)}</span></div></div>
      <b>What happens next</b>
      <ol class="steps"><li><span>1</span>An engineer on the ${esc(r.team)} team picks it up and reviews your details.</li>
        <li><span>2</span>You'll get an email for every update. Reply to it, or here, to add more info.</li>
        <li><span>3</span>If it gets worse, for example all your orders stop, raise it as urgent.</li></ol>
      <div class="actions"><button class="btn" id="c-view">View request</button><button class="btn ghost" id="c-back">${esc(backLabel)}</button></div></div>`;
    $('#c-view', el).onclick = () => onView(r.key);
    $('#c-back', el).onclick = onBack;
  }

  // ---- My requests ----
  async function requests(el, { onOpen, onNew, onFeature }) {
    el.innerHTML = '<p class="muted">Loading…</p>';
    const { tickets } = await api('/api/tickets');
    el.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><h2 style="margin:0">My requests</h2>
      <span style="display:flex;gap:10px"><button class="btn ghost" id="r-feat">Request a feature</button><button class="btn" id="r-new">Report an issue</button></span></div>` + (tickets.length ? tickets.map((t) => `<button class="reqrow" data-k="${esc(t.key)}">
      <div class="top"><b>${esc(t.key)} · ${esc(t.summary)}</b><span class="st ${stc(t.status)}">${esc(t.status)}</span></div>
      <div class="small muted">${esc(t.category)} · ${esc(t.store)} · ${t.type === 'feature' ? 'Feature request' : `<b class="${t.priority}">${t.priority}</b>`} · raised ${esc(when(t.created))}</div></button>`).join('')
      : '<p class="muted">No requests yet.</p>');
    $$('.reqrow', el).forEach((b) => b.onclick = () => onOpen(b.dataset.k));
    $('#r-new', el).onclick = onNew; $('#r-feat', el).onclick = onFeature;
    return tickets;
  }

  // ---- request detail + replies ----
  async function detail(el, key, cfg, { onBack, silent }) {
    if (!silent) el.innerHTML = '<p class="muted">Loading…</p>';
    const t = await api('/api/tickets/' + key), feature = t.type === 'feature';
    el.innerHTML = `<button class="link" id="d-back">← My requests</button>
      <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;margin-top:10px"><h2 style="margin:0">${esc(t.summary)}</h2><span class="st ${stc(t.status)}">${esc(t.status)}</span></div>
      <div class="small muted">${esc(t.key)} · raised ${esc(when(t.created))}</div>
      ${feature ? stepper(t.status) : ''}
      ${feature && t.onRoadmap ? '<div class="pnote">This is on the <a href="#help/roadmap">product roadmap</a>.</div>' : ''}
      <div class="facts">${feature ? `<span class="muted">Type</span><span>Feature request · ${esc(t.featureKind)}</span>`
        : `<span class="muted">Priority</span><span><b class="${t.priority}">${esc(t.priorityLabel)}</b> · ${t.repliedAt ? 'first reply sent ' + esc(when(t.repliedAt)) : 'first reply by ' + esc(when(t.replyBy))}</span>`}
        <span class="muted">Brand</span><span>${esc(t.store)}</span><span class="muted">Area</span><span>${esc(t.category)}</span>
        ${t.page ? `<span class="muted">OMS page</span><span>${esc(t.page)}</span>` : ''}
        ${t.impact ? `<span class="muted">Impact</span><span>${esc(t.impact)}</span>` : ''}${t.orderIds ? `<span class="muted">Order IDs</span><span>${esc(t.orderIds)}</span>` : ''}
        <span class="muted">Team</span><span>${esc(t.team)}</span></div>
      <div class="msg"><b>${esc(cfg.me.name)}</b> <span class="small muted">${esc(when(t.created))}</span><div style="white-space:pre-wrap">${esc(t.description)}</div>
        ${(t.attachments || []).length ? `<div class="chips">${t.attachments.map((a) => `<span class="chip">📎 ${esc(a)}</span>`).join('')}</div>` : ''}</div>
      ${(t.comments || []).map((c) => `<div class="msg ${c.fromSupport ? 'sup' : ''}"><b>${esc(c.author)}</b> <span class="small muted">${c.created ? esc(when(c.created)) : ''}</span><div style="white-space:pre-wrap">${esc(c.body)}</div></div>`).join('')}
      <div class="field"><label>Reply</label><textarea id="d-reply" style="min-height:80px" placeholder="Add more detail or answer a question"></textarea></div>
      <div id="d-err"></div><div class="actions"><button class="btn" id="d-send">Send reply</button></div>`;
    $('#d-back', el).onclick = onBack;
    $('#d-send', el).onclick = async () => {
      const text = $('#d-reply', el).value.trim(); if (!text) return;
      $('#d-send', el).disabled = true;
      try { await api(`/api/tickets/${key}/comments`, { method: 'POST', body: { text } }); detail(el, key, cfg, { onBack }); }
      catch (e) { $('#d-err', el).innerHTML = `<div class="err">${esc(e.message)}</div>`; $('#d-send', el).disabled = false; }
    };
  }
  const busy = (el) => { const r = el.querySelector('#d-reply'); return r && (r.value || document.activeElement === r); };

  return { $, $$, esc, api, when, kb, signIn, confirmation, requests, detail, busy, debounce, isOpen, stepper, kbLinks, wireKb };
})();
