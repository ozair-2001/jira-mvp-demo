# XStak OMS: Get help demo

Shows how **Get help** could look inside the XStak OMS dashboard. The link opens straight on the dashboard,
already signed in. A merchant opens Get help, fills in one form and sees when support will reply.

The OMS menu, pages, ticket areas and help articles all come from [`oms.js`](oms.js), written from a walk through
the live OMS menus on 24 Dec 2026. When the OMS changes, update that file. It holds no real brand, customer or order data.

## The full version

This is the simple version. The full demo, with the start page, the XStak Help Center and the support agent queue,
is saved on the branch [`backup/full-demo-2026-12-24`](../../tree/backup/full-demo-2026-12-24).

- To look at it: `git switch backup/full-demo-2026-12-24`, then `node server.js`.
- To bring it back to the live link: merge that branch's files into `main` through a pull request.

## Run it

Needs Node 18 or newer (`node -v`). No `npm install`.

```bash
cp .env.example .env     # first time only; leave the JIRA_ lines empty for demo data
node server.js           # open http://localhost:3000
```

With the JIRA_ lines empty the app runs on **demo data**: nothing is sent to Jira. Data is kept in
`data/mock-tickets.json`; delete that file to start fresh.

## Demo script (about 2 minutes)

1. Open the link: the OMS dashboard. Open **Orders > Order Management** in the menu.
2. Click **Get help** (top bar or sidebar). The area is already set to Orders from the page you came from.
3. Type "order missing" as the summary: help articles appear. Click one to read the steps.
4. Describe the issue and pick **All orders stopped** as the impact. The button turns red, "Send as urgent".
5. Send. The confirmation shows the ticket number, Urgent (P1) and a first-reply-by time.
6. **View request**, or the **My requests** tab, shows the ticket and lets the merchant add a reply.

## Deploy (Render, free)

`render.yaml` sets up a free web service on sample data, and Render redeploys on every push to `main`.
The free plan sleeps after 15 minutes idle, so the first visit takes about a minute, and demo tickets reset
when it restarts. Anyone with the link can open it. `MODE=mock` keeps it off Jira even if Jira variables are
added by mistake; remove it to go live.

## Connect real Jira

1. A **Jira Service Management** space (not a software or business space) where your account is an agent.
2. Fill `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN` in `.env` (never paste the token anywhere else).
3. `node server.js --discover` lists service desk and request type ids; put them in `ROUTES`.
4. Add the demo merchant emails as customers of that space, or set `CREATE_CUSTOMERS=true` with a Jira admin account.
5. `node server.js`: the badge says **LIVE Jira**. Tickets are raised in Jira on the merchant's behalf
   (`raiseOnBehalfOf`), priority is set from impact, attachments uploaded, and replies sync both ways.

Merchant replies in live mode are posted by the token's account with the merchant's name in front,
because the JSM API has no "comment on behalf of".

## Not in this demo

Real OMS login · real knowledge base search (15 short articles are built in) · separate Jira custom fields for
brand/page/impact (they go into the description) · a database (JSON file in `data/`).
