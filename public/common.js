// Shared pieces used by the Help Center (help.html) and the OE Get help panel (oe.html).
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
  const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  // ---- simulated sign-in (stands in for the JSM login on the portal, or the OE login) ----
  function signIn(el, cfg, { title, note, onDone }) {
    el.innerHTML = `<div class="card signin"><h2>${esc(title)}</h2><div class="muted">${esc(note)}</div>
      ${cfg.merchants.map((m) => `<button class="who" data-e="${esc(m.email)}"><b>${esc(m.name)}</b><br>
        <span class="small muted">${esc(m.email)} · ${m.stores.length} store${m.stores.length > 1 ? 's' : ''}</span></button>`).join('')}
      <p class="small muted" style="margin-top:16px"><span class="badge mode ${cfg.mode}">${cfg.mode === 'live' ? 'LIVE Jira' : 'Demo data: no Jira calls'}</span></p></div>`;
    $$('.who', el).forEach((b) => b.onclick = async () => { const r = await api('/api/login', { method: 'POST', body: { email: b.dataset.e } }); cfg.me = r.me; onDone(); });
  }

  // ---- knowledge base suggestions ----
  async function kb(q) { return (await api('/api/kb?q=' + encodeURIComponent(q || ''))).articles; }

  // ---- Report a problem / urgent / question / feature form (BR-04..BR-10, BR-12, BR-14) ----
  const TITLES = { problem: 'Report a problem', urgent: 'Report an urgent issue', question: 'Ask a question', feature: 'Request a feature or change' };
  function reportForm(el, cfg, { category, store, platform, summary, page, compact, onCancel, onDone }) {
    const cat = cfg.categories.find((c) => c.id === category);
    const kind = cat.kind;
    const pl = cfg.priorityLabels, sla = cfg.sla;
    const descLabel = kind === 'question' ? 'Your question' : kind === 'feature' ? 'What would you like, and why?' : "What's happening?";
    const descPh = kind === 'question' ? 'What are you trying to set up or understand?' : kind === 'feature'
      ? 'What would you like to be able to do?\nWhy does it matter for your business?'
      : 'What did you try to do?\nWhat happened instead?\nWhen did it start? Is it every time or some of the time?';
    const files = [];
    el.innerHTML = `<div class="form">
      ${compact ? '' : `<div class="crumb"><a href="#home">Help Center</a> / ${esc(cat.label)}</div>`}
      <h2>${esc(TITLES[kind])}</h2>
      <div class="muted small">Takes about 2 minutes. The more detail you add, the fewer follow-up questions we'll need to ask.</div>
      <div style="display:grid;grid-template-columns:${compact ? '1fr' : '1fr 260px'};gap:24px;align-items:start">
      <div>
        ${compact ? `<div class="pnote" style="margin-top:14px">Store <b>${esc(store)}</b> · ${esc(platLabel(cfg, platform))}${page ? ` · page: ${esc(page)}` : ''}<br><span class="small muted">Added to your request automatically</span></div>` : `
        <div class="grid2 field">
          <div><label class="flabel">Which store? <span class="req">*</span></label>
            <select id="f-store">${cfg.me.stores.map((s) => `<option ${s === store ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></div>
          <div><label class="flabel">Where is it happening? <span class="req">*</span></label>
            <select id="f-platform">${cfg.platforms.map((p) => `<option value="${p.id}" ${p.id === platform ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}</select></div>
        </div>`}
        ${kind === 'problem' ? `<div class="field"><label class="flabel">Is this stopping you from taking orders right now? <span class="req">*</span></label>
          ${Object.entries(cfg.impacts).map(([k, v]) => `<label class="radio" data-k="${k}"><input type="radio" name="impact" value="${k}"><span><b>${esc(v.label)}</b><span class="small muted">${esc(v.hint)}</span></span></label>`).join('')}
          <div class="pnote" id="f-pnote">Priority is set automatically from your answer. You don't need to choose it.</div></div>` : ''}
        ${kind === 'urgent' ? `<div class="pnote urgent field">This goes straight to the urgent queue as <b>${esc(pl.P1)}</b>. First reply within ${esc(sla.P1)}.</div>` : ''}
        <div class="field"><label>Summary <span class="req">*</span></label>
          <input id="f-summary" maxlength="250" placeholder="${kind === 'urgent' ? 'e.g. Checkout shows an error for all customers' : 'e.g. Orders from website not showing in OE since this morning'}" value="${esc(summary || '')}"></div>
        ${compact ? '<div id="f-kb"></div>' : ''}
        <div class="field"><label>${esc(descLabel)} <span class="req">*</span></label><textarea id="f-desc" placeholder="${esc(descPh)}"></textarea></div>
        ${kind === 'problem' || kind === 'urgent' ? `<div class="field"><label>Order IDs or page link <span class="opt">(helps us find it fast)</span></label>
          <input id="f-orders" placeholder="e.g. #10234, #10241 or https://yourstore.com/checkout"></div>` : ''}
        <div class="field"><div class="drop" id="f-drop"><b>Add a screenshot or screen recording</b><br>
          <span class="small muted">It's the quickest way for us to see the issue. Drag files here, paste, or <button type="button" class="link" id="f-browse">browse</button>.</span>
          <input type="file" id="f-files" multiple hidden><div class="chips" id="f-chips"></div></div></div>
        <div id="f-err"></div>
        <div class="actions"><button class="btn ${kind === 'urgent' ? 'red' : ''}" id="f-send">Send request</button><button class="link" id="f-cancel">Cancel</button></div>
      </div>
      ${compact ? '' : `<aside class="side"><div class="kbbox"><h4>These might fix it</h4><div id="f-kb"><span class="small muted">Suggestions appear as you type your summary.</span></div></div>
        <div class="kbbox rt"><h4>Response times</h4><div><span>Urgent</span><b>${esc(sla.P1)}</b></div><div><span>High</span><b>${esc(sla.P2)}</b></div><div><span>Normal</span><b>${esc(sla.P3)}</b></div></div></aside>`}
      </div></div>`;

    // impact → live priority note
    $$('input[name=impact]', el).forEach((r) => r.onchange = () => {
      $$('.radio', el).forEach((x) => x.classList.toggle('on', x.dataset.k === r.value));
      const p = cfg.impacts[r.value].priority;
      $('#f-pnote', el).innerHTML = `Priority will be set to <b class="${p}">${esc(pl[p])}</b> automatically. You don't need to choose it.`;
    });
    // knowledge base while typing (BR-16)
    const showKb = debounce(async () => {
      if (!$('#f-summary', el)) return;
      const arts = await kb($('#f-summary', el).value);
      if (!$('#f-kb', el)) return;
      $('#f-kb', el).innerHTML = arts.length
        ? (compact ? '<div class="kbbox" style="margin-top:8px"><h4>These might fix it</h4>' : '') + arts.map((a) => `<a href="#" onclick="return false">${esc(a)}</a>`).join('') + (compact ? '</div>' : '')
        : (compact ? '' : '<span class="small muted">No matching articles yet.</span>');
    });
    $('#f-summary', el).oninput = showKb; if (summary) showKb();
    // attachments: drag, paste, browse (BR-10)
    const addFiles = (list) => { for (const f of list) if (files.length < 5) files.push(f); $('#f-chips', el).innerHTML = files.map((f) => `<span class="chip">📎 ${esc(f.name)}</span>`).join(''); };
    const drop = $('#f-drop', el);
    $('#f-browse', el).onclick = () => $('#f-files', el).click();
    $('#f-files', el).onchange = (e) => addFiles(e.target.files);
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('hover'); };
    drop.ondragleave = () => drop.classList.remove('hover');
    drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('hover'); addFiles(e.dataTransfer.files); };
    el.onpaste = (e) => { if (e.clipboardData.files.length) addFiles(e.clipboardData.files); };
    $('#f-cancel', el).onclick = onCancel;
    $('#f-send', el).onclick = async () => {
      const err = (m) => { $('#f-err', el).innerHTML = `<div class="err">${esc(m)}</div>`; };
      const impact = ($('input[name=impact]:checked', el) || {}).value;
      const body = { category, impact, page,
        store: compact ? store : $('#f-store', el).value, platform: compact ? platform : $('#f-platform', el).value,
        summary: $('#f-summary', el).value.trim(), description: $('#f-desc', el).value.trim(), orderIds: ($('#f-orders', el) || {}).value?.trim() || '' };
      if (kind === 'problem' && !impact) return err('Tell us whether this is stopping you from taking orders.');
      if (!body.summary || !body.description) return err('Please add a summary and tell us what is happening.');
      const btn = $('#f-send', el); btn.disabled = true; btn.textContent = 'Sending…';
      try {
        body.files = await Promise.all(files.map((f) => new Promise((res, rej) => {
          if (f.size > 10e6) return rej(new Error(`${f.name} is over 10 MB`));
          const r = new FileReader(); r.onload = () => res({ name: f.name, type: f.type, data: r.result.split(',')[1] }); r.onerror = rej; r.readAsDataURL(f);
        })));
        onDone(await api('/api/tickets', { method: 'POST', body }));
      } catch (e) { err(e.message); btn.disabled = false; btn.textContent = 'Send request'; }
    };
  }
  const platLabel = (cfg, id) => (cfg.platforms.find((p) => p.id === id) || { label: id }).label;

  // ---- confirmation (BR-17) ----
  function confirmation(el, r, { onView, onBack, backLabel }) {
    el.innerHTML = `<div class="conf">
      <div class="head"><div class="tick">✓</div><div><h2>We've got your request</h2>
        <div class="muted small">Ticket <b>${esc(r.key)}</b> · confirmation sent to ${esc(r.email)}</div></div></div>
      <div class="boxes"><div><span class="small muted">Priority</span><b class="${r.priority}">${esc(r.priorityLabel)}</b><span class="small muted">${esc(r.impact)}</span></div>
        <div><span class="small muted">First reply by</span><b>${esc(when(r.replyBy))}</b><span class="small muted">Within ${esc(r.sla)}</span></div></div>
      <b>What happens next</b>
      <ol class="steps"><li><span>1</span>An engineer on the ${esc(r.team)} team picks it up and reviews your details.</li>
        <li><span>2</span>You'll get an email for every update. Reply to it, or here, to add more info.</li>
        <li><span>3</span>If it gets worse, for example checkout goes down, raise it as urgent.</li></ol>
      <div class="actions"><button class="btn" id="c-view">View request</button><button class="btn ghost" id="c-back">${esc(backLabel)}</button></div></div>`;
    $('#c-view', el).onclick = () => onView(r.key);
    $('#c-back', el).onclick = onBack;
  }

  // ---- My requests ----
  async function requests(el, { onOpen, onNew }) {
    el.innerHTML = '<p class="muted">Loading…</p>';
    const { tickets } = await api('/api/tickets');
    el.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><h2 style="margin:0">My requests</h2>
      ${onNew ? '<button class="btn" id="r-new">New request</button>' : ''}</div>` + (tickets.length ? tickets.map((t) => `<button class="reqrow" data-k="${esc(t.key)}">
      <div class="top"><b>${esc(t.key)} · ${esc(t.summary)}</b><span class="st ${stc(t.status)}">${esc(t.status)}</span></div>
      <div class="small muted">${esc(t.category)} · ${esc(t.store)} · <b class="${t.priority}">${t.priority}</b> · raised ${esc(when(t.created))}</div></button>`).join('')
      : '<p class="muted">No requests yet.</p>');
    $$('.reqrow', el).forEach((b) => b.onclick = () => onOpen(b.dataset.k));
    if (onNew) $('#r-new', el).onclick = onNew;
    return tickets;
  }

  // ---- request detail + replies ----
  async function detail(el, key, cfg, { onBack, silent }) {
    if (!silent) el.innerHTML = '<p class="muted">Loading…</p>';
    const t = await api('/api/tickets/' + key);
    el.innerHTML = `<button class="link" id="d-back">← My requests</button>
      <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;margin-top:10px"><h2 style="margin:0">${esc(t.summary)}</h2><span class="st ${stc(t.status)}">${esc(t.status)}</span></div>
      <div class="small muted">${esc(t.key)} · raised ${esc(when(t.created))}</div>
      <div class="facts"><span class="muted">Priority</span><span><b class="${t.priority}">${esc(t.priorityLabel)}</b> · first reply by ${esc(when(t.replyBy))}</span>
        <span class="muted">Store</span><span>${esc(t.store)}</span><span class="muted">Where</span><span>${esc(t.platform)} · ${esc(t.category)}</span>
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

  return { $, $$, esc, api, when, kb, signIn, reportForm, confirmation, requests, detail, busy, debounce, platLabel };
})();
