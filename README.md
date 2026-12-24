# XStak ticket flow MVP

A working version of the proposal in *BRD XStak merchant ticket flow redesign* and the
*before and after* deck: merchants describe the problem, and we do the routing and prioritising.

The demo covers the **OMS** only. The ticket areas, OMS pages, help articles and the demo OMS menu all come from
[`oms.js`](oms.js), which was written from a walk through the live OMS menus on 24 Dec 2026. When the OMS changes,
update that file and every page follows. It holds no real brand, customer or order data.

| Page | What it shows | BRD |
| --- | --- | --- |
| `/` | Launcher with the 7 → 6 → 2 step comparison | |
| `/help.html` | **XStak Help Center** (Phases 1–2): problem tiles, urgent path, search, reply-time promise, guided form, confirmation, My requests | BR-01..BR-17 |
| `/oe.html` | **Get help inside the OMS** (Phase 3): the OMS menu and pages, with a full Get help page. Already signed in, one form, brand/account/page added automatically | BR-18..BR-20 |
| `/agent.html` | **Support agent queue** (demo data only): what the support team receives | |

## Run it

Needs Node 18 or newer (`node -v`). No `npm install`.

```bash
cp .env.example .env     # first time only; leave the JIRA_ lines empty for demo data
node server.js           # open http://localhost:3000
```

With the JIRA_ lines empty the app runs on **demo data**: nothing is sent to Jira, and the agent
queue stands in for Jira. Data is kept in `data/mock-tickets.json`; delete that file to start fresh.

## Demo script (about 5 minutes)

1. **Launcher** (`/`): today 7 steps; Help Center 6; inside the OMS 2.
2. **Help Center**: sign in as Ayesha (stands in for today's sign-in). Point out the urgent banner,
   the nine problem tiles that follow the OMS menu, internal portals gone, response times up front.
   Type "order missing" in search: guides appear (click one to read the steps), with "Report a problem" underneath.
3. Click **Couriers & shipping**. Pick a brand (Ayesha has three) and the OMS page. Choose
   "Some orders are affected": the form says priority will be **High (P2)** automatically.
   Type a summary: "These might fix it" articles appear. Add order IDs and a screenshot. Send.
4. **Confirmation**: ticket number, High (P2), *first reply by* an actual time, what happens next.
5. **Agent queue** (other window): the ticket is there with brand, area, OMS page, impact, order IDs and
   attachment, routed to a team, P1s on top. Reply as Sara.
6. Back in the Help Center, **My requests** → the reply appears within 5 seconds. Reply back; the
   agent's status flips to "Waiting for support".
7. **Inside the OMS** (`/oe.html`): already signed in. Open **Orders > Order Management**, then **Get help** (top bar or sidebar).
   A full page opens with one form: type "order missing" (articles are suggested), the area is
   already set to Orders from the page you came from, pick **All orders stopped** in the Impact dropdown → the button turns
   red, "Send as urgent". Details are optional. Urgent (P1), reply within 30 minutes. My requests and
   request detail are tabs on the same page.

## Deploy a shareable link (Render, free)

1. Sign in at render.com with GitHub and allow it to see this repo.
2. **New → Blueprint**, pick this repo, click **Apply**. `render.yaml` sets up a free web service on sample data.
3. Open the `https://xstak-ticket-mvp-….onrender.com` link it gives you.

The free plan sleeps after 15 minutes idle, so the first visit takes about a minute, and demo tickets reset
when it restarts. Anyone with the link can open every page, including the agent queue, so share it only
with your team. `MODE=mock` keeps it off Jira even if Jira variables are added by mistake; remove it to go live.

## Connect real Jira

1. A **Jira Service Management** space (not a software or business space) where your account is an agent.
2. Fill `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN` in `.env` (never paste the token anywhere else).
3. `node server.js --discover` lists service desk and request type ids; put them in `ROUTES`.
4. Add the demo merchant emails as customers of that space, or set `CREATE_CUSTOMERS=true` with a Jira admin account.
5. `node server.js`: the badge says **LIVE Jira**. Tickets are raised in Jira on the merchant's behalf
   (`raiseOnBehalfOf`), priority is set from impact, attachments uploaded, and replies sync both ways.
   Agents use Jira itself; `/agent.html` is for demo data only.

## How it maps to the BRD

| BRD | In the MVP |
| --- | --- |
| BR-01 brand colours | XStak purple buttons and titles; nothing looks disabled |
| BR-02 hide internal portals | Only merchant problem tiles shown; "jira service" and DevOps gone |
| BR-03 response times on home | "What happens after you submit" + urgent banner |
| BR-04 hide "on behalf of" | Identity comes from the sign-in, never from the form |
| BR-05/06 store, platform | "Which brand?" (the merchant's own brands) and "Where in the OMS?" (the pages for that area) |
| BR-07/14 impact → priority | "Is this stopping you from processing orders?" sets P1/P2/P3; no priority field |
| BR-08/09/10 guided details | "What's happening?" prompts, order IDs field, drag/paste/browse screenshots |
| BR-11/12/13 problem tiles, new types, urgent | 9 tiles + Ask a question + Request a feature or integration; urgent banner → P1 |
| BR-15 routing | Area → team (demo) or service desk + request type (`ROUTES`, live) |
| BR-16 article suggestions | Search, form sidebar and Get help page (15 short OMS articles built in for now) |
| BR-17 confirmation | Ticket no., priority, first-reply-by time, next steps |
| BR-18/19 Get help page, prefill | `/oe.html`: no sign-in, brand/page/email added automatically, area picked from the page |
| BR-20 articles + open requests | "Try these first" + "See my open requests (n)" |
| BR-21 email fallback | Shown as the "Can't sign in? Email support" line; JSM's email channel does the rest |

## Not in this MVP

Real OMS login (a picker stands in) · real knowledge base search (a fixed list of articles) ·
separate Jira custom fields for brand/page/impact (they go into the description) · approvals,
satisfaction ratings · a database (JSON file in `data/`).

Merchant replies in live mode are posted by the token's account with the merchant's name in front,
because the JSM API has no "comment on behalf of".
