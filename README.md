# XStak OMS: Get help demo

Shows how **Get help** could look inside the XStak OMS dashboard. The link opens straight on the dashboard,
already signed in. In Get help a merchant can report an issue, request a feature, see the product roadmap and follow
their requests.

The other side is the **team dashboard**, at its own address: add `/team` to the link. It shows support and management
how the same tickets arrive: an overview, a list and board of issues, feature requests by stage, and the client roadmap.

The OMS menu, pages, ticket areas and help articles all come from [`oms.js`](oms.js), written from a walk through
the live OMS menus on 24 Dec 2026. When the OMS changes, update that file. It holds no real brand, customer or order data.

- [`roadmap.js`](roadmap.js): the items on the client roadmap. **They are samples.** Put the real list there and set `SAMPLE` to `false` to remove the "Sample" marks.
- [`sample-data.js`](sample-data.js): the made-up tickets both sides start with.

## The full version

This is the simple version. The first full demo, with the start page, the XStak Help Center and the older agent queue,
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

## Demo script (about 4 minutes)

Open the link in one tab and the same link with `/team` in a second tab.

**Report an issue**

1. Client tab: open **Orders > Order Management**, then **Get help**. The area is already set to Orders.
2. Type "order missing" as the summary: help articles appear. Click one to read the steps.
3. Describe the issue, pick **P0 Urgent** as the priority and send. The confirmation shows when support will first reply.
   The scale is P0 Urgent, P1 High, P2 Medium, P3 Low, and the team can change it later.
4. Team tab: the ticket appears by itself under **Issues** within about 5 seconds. Open it, reply, change the status.
5. Client tab: **My requests** shows the reply and the new status.

**Request a feature**

1. Client tab: **Get help > Request a feature**. Type "stock alert": it shows the matching roadmap item, so the client can
   click **I want this** instead of asking again.
2. Type something new, say why it is needed, pick the type and send. It starts as **Under review**.
3. Team tab: **Feature requests**. Open it and set the status to **Coming soon**, then write the title and one line clients
   will see and click **Add to roadmap**.
4. Client tab: **Roadmap** now shows it, and the client's own request has moved to Coming soon.
5. Setting **In development** moves it across. **Released** takes it off the roadmap.

## Deploy (Render, free)

`render.yaml` sets up a free web service on sample data, and Render redeploys on every push to `main`.
The free plan sleeps after 15 minutes idle, so the first visit takes about a minute, and demo tickets reset
when it restarts. Anyone with the link can open it, and `/team` has no sign-in either, so keep real data out. `MODE=mock` keeps it off Jira even if Jira variables are
added by mistake; remove it to go live.

## Connect real Jira

1. A **Jira Service Management** space (not a software or business space) where your account is an agent.
2. Fill `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN` in `.env` (never paste the token anywhere else).
3. `node server.js --discover` lists service desk and request type ids; put them in `ROUTES`.
4. Add the demo merchant emails as customers of that space, or set `CREATE_CUSTOMERS=true` with a Jira admin account.
5. `node server.js`: the badge says **LIVE Jira**. Tickets are raised in Jira on the merchant's behalf
   (`raiseOnBehalfOf`), the priority the client picked is set, attachments uploaded, and replies sync both ways.

Merchant replies in live mode are posted by the token's account with the merchant's name in front,
because the JSM API has no "comment on behalf of".

Feature requests go to the `OE:feature` entry in `ROUTES` (or the default). The team dashboard is switched off in live mode,
because the team would work in Jira. Roadmap votes are kept in this app's own file.

## Not in this demo

Real OMS login · real knowledge base search (15 short articles are built in) · separate Jira custom fields for
brand/page (they go into the description) · a database (JSON file in `data/`).
