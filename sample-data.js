// Made-up tickets, so the demo has something to show on both sides. Demo data mode only.
// Every brand, person and order here is invented. Times are minutes before the server first starts.
'use strict';
const AGENTS = ['Sara', 'Hamza', 'Nida', 'Omar'];
const agentName = (a) => `${a} (XStak Support)`;

const AYESHA = { name: 'Ayesha Khan', email: 'ayesha@demo-fashion.example' };
const BILAL = { name: 'Bilal Ahmed', email: 'bilal@demo-retail.example', store: 'Demo Retail' };
const SHOES = { name: 'Usman Tariq', email: 'usman@sample-shoes.example', store: 'Sample Shoes' };
const BEAUTY = { name: 'Hira Malik', email: 'hira@sample-beauty.example', store: 'Sample Beauty' };
const HOME = { name: 'Daniyal Raza', email: 'daniyal@sample-home.example', store: 'Sample Home' };

// thread: [minutes after the ticket was raised, 'A' for the assignee or 'C' for the client, text]
const ISSUES = [
  { ago: 5000, who: SHOES, category: 'orders', priority: 'P0', page: 'Orders > Order Management', status: 'Resolved', assignee: 'Hamza', summary: 'No new orders in the OMS since midnight',
    description: 'The last order we see is from 11:50 pm. Shopify has 40 more after that.',
    thread: [[12, 'A', 'We can see the gap and are checking the Shopify connection now.'], [70, 'A', 'The connection is back and the missing orders have synced. Please check on your side.'], [85, 'C', 'All there now, thank you.']] },
  { ago: 4000, who: BILAL, category: 'question', priority: 'P3', page: 'Settings > Order Assigning Rules', status: 'Resolved', assignee: 'Nida', summary: 'How do I send Lahore orders to one location?',
    description: 'We want every Lahore order to go to the Gulberg store.',
    thread: [[90, 'A', 'Open Settings > Order Assigning Rules, click Add New Rule, choose the city and pick the location.']] },
  { ago: 3200, who: BEAUTY, category: 'products', priority: 'P2', page: 'PIM > Product Listing', status: 'Waiting for customer', assignee: 'Nida', summary: '12 new products not showing in Product Listing',
    description: 'We added them on Shopify two days ago.', thread: [[240, 'A', 'Could you send us two or three of the SKUs, so we can trace them?']] },
  { ago: 2900, who: { ...AYESHA, store: 'Demo Fashion Kids' }, category: 'reports', priority: 'P2', page: 'Reports', status: 'Resolved', assignee: 'Sara', summary: 'Order Dump is missing Sunday',
    description: 'The file has Saturday and Monday, but no rows for Sunday.', thread: [[400, 'A', 'Thanks for flagging this. The Sunday rows are back, please download the report again.']] },
  { ago: 1700, who: SHOES, category: 'messages', priority: 'P2', page: 'Communications > Communication Type', status: 'Open', summary: 'Order Dispatch SMS shows the old store name',
    description: 'We renamed the store last week. The message still has the old name.' },
  { ago: 1500, who: BILAL, category: 'inventory', priority: 'P2', page: 'Inventory Management > Sync POS', status: 'In progress', assignee: 'Hamza', summary: 'Sync POS did not bring in new prices',
    description: 'Products and stock came through, prices did not.', thread: [[200, 'A', 'We can reproduce this and are looking into the price step.']] },
  { ago: 1300, who: HOME, category: 'returns', priority: 'P1', page: 'Orders > Return/Exchange Management', status: 'In progress', assignee: 'Nida', summary: 'Returned orders stuck in Return Verification',
    description: 'Five returns reached the store but we cannot accept them.', orderIds: '#20871, #20874', thread: [[310, 'A', 'Sorry for the wait. We are checking these two orders first.']] },
  { ago: 600, who: BEAUTY, category: 'settings', priority: 'P3', page: 'Settings > Sales Channels', status: 'Open', assignee: 'Omar', summary: 'Cannot add a second Daraz store',
    description: 'Configure New Channel stops after the first step.' },
  { ago: 420, who: HOME, category: 'inventory', priority: 'P1', page: 'Inventory Management > Price & Quantity Update', status: 'Waiting for customer', assignee: 'Sara', summary: 'Quantity upload finished but stock is unchanged',
    description: 'Uploaded 300 rows this morning. The status says complete.', thread: [[60, 'A', 'Could you attach the file you uploaded, so we can compare it?']] },
  { ago: 310, who: BEAUTY, category: 'courier', priority: 'P1', page: 'Orders > Order Management', status: 'Open', summary: 'Packaging slips print without the city',
    description: 'The rider sends the parcels back because the city is blank.', orderIds: '#31022' },
  { ago: 260, who: SHOES, category: 'access', priority: 'P2', page: 'Settings > Users', status: 'In progress', assignee: 'Sara', summary: 'New user cannot see our brand',
    description: 'We added a user for the warehouse. They log in and see an empty screen.', thread: [[40, 'A', 'Checking the brand access on that user now.']] },
  { ago: 95, who: { ...AYESHA, store: 'Demo Fashion' }, category: 'courier', priority: 'P1', page: 'Orders > Order Management', status: 'In progress', assignee: 'Hamza', summary: 'Courier booking fails for Quetta orders',
    description: 'Every Quetta order fails when we book it. Other cities are fine.', orderIds: '#10239, #10241', thread: [[20, 'A', 'Thanks for the order IDs. We are checking the Quetta city mapping with the courier.']] },
  { ago: 45, who: HOME, category: 'orders', priority: 'P1', page: 'Orders > Order Management', status: 'Open', summary: 'Split order shows the wrong total',
    description: 'After splitting, both parts show the full amount.', orderIds: '#20903' },
  { ago: 18, who: SHOES, category: 'orders', priority: 'P0', page: 'Orders > Order Management', status: 'Open', summary: 'Cannot book or dispatch any orders',
    description: 'Every order gives an error when we click book. Started about 20 minutes ago.' },
];

// roadmap: the id of the item in roadmap.js that this request led to
const FEATURES = [
  { ago: 30000, who: { ...AYESHA, store: 'Demo Fashion' }, category: 'reports', featureKind: 'New feature', status: 'In development', assignee: 'Omar', roadmap: 'scheduled-reports', summary: 'Email me the Sales Report every Monday',
    description: 'Our team downloads it by hand every week and sometimes forgets.', thread: [[2900, 'A', 'We are building this now. You can follow it on the roadmap.']] },
  { ago: 26000, who: HOME, category: 'inventory', featureKind: 'New feature', status: 'In development', assignee: 'Omar', roadmap: 'low-stock-alerts', summary: 'Warn us when a product is about to run out',
    description: 'We find out only when a customer complains.' },
  { ago: 15000, who: BEAUTY, category: 'products', featureKind: 'Change to something that exists', status: 'Coming soon', assignee: 'Omar', roadmap: 'bundle-bulk-edit', summary: 'Change prices on many bundles at once',
    description: 'Before a sale we edit more than 60 bundles one by one.' },
  { ago: 9000, who: SHOES, category: 'settings', featureKind: 'New integration', status: 'Not planned', assignee: 'Omar', summary: 'Connect our in-house loyalty app',
    description: 'We built our own loyalty app and want orders to flow into it.', thread: [[1500, 'A', 'We cannot plan this for one brand right now, but we have noted it in case more brands ask.']] },
  { ago: 2600, who: BILAL, category: 'orders', featureKind: 'Change to something that exists', status: 'Under review', summary: 'Add a note to many orders at once',
    description: 'We add the same gift note to about 50 orders before Eid.' },
  { ago: 700, who: SHOES, category: 'returns', featureKind: 'New feature', status: 'Under review', summary: 'Show the most common return reasons',
    description: 'It would help us fix sizing problems sooner.' },
];

function seed(now = Date.now()) {
  const at = (mins) => new Date(now - mins * 60000).toISOString();
  const make = (type, prefix, first) => (x, i) => {
    const { ago, who, thread = [], ...rest } = x;
    return { key: `${prefix}-${first + i}`, type, ...who, platform: 'OE', priority: null, orderIds: '', page: '', attachments: [], ...rest, created: at(ago),
      comments: thread.map(([after, from, text]) => ({ author: from === 'A' ? agentName(x.assignee) : who.name, fromSupport: from === 'A', body: text, created: at(ago - after) })) };
  };
  return [...ISSUES.map(make('issue', 'OE', 1201)), ...FEATURES.map(make('feature', 'FR', 101))];
}
module.exports = { AGENTS, agentName, seed };
