// The product roadmap that clients see under Get help > Roadmap.
// To publish the real list: replace ITEMS and set SAMPLE to false (this removes the "Sample" tags and the notice).
//   stage: 'dev'  = In development
//          'soon' = Coming soon
//   area:  one of the CATEGORIES ids in oms.js
//   votes: how many clients asked for it so far
'use strict';
const SAMPLE = true;
const ITEMS = [
  { id: 'scheduled-reports', stage: 'dev', area: 'reports', title: 'Scheduled reports by email', desc: 'Pick a report and get it in your inbox every day, week or month.', votes: 14 },
  { id: 'low-stock-alerts', stage: 'dev', area: 'inventory', title: 'Low-stock alerts', desc: 'Set a minimum quantity and get told before a product runs out.', votes: 11 },
  { id: 'saved-filters', stage: 'dev', area: 'orders', title: 'Saved order filters', desc: 'Save the filters you use most and open them in one click.', votes: 6 },
  { id: 'pickup-app', stage: 'soon', area: 'orders', title: 'Mobile app for store pickup', desc: 'Store staff can find, pack and hand over pickup orders from a phone.', votes: 9 },
  { id: 'bundle-bulk-edit', stage: 'soon', area: 'products', title: 'Bulk edit for bundles', desc: 'Change prices and items on many bundles at the same time.', votes: 5 },
  { id: 'dark-mode', stage: 'soon', area: 'settings', title: 'Dark mode', desc: 'A darker look for teams who work late shifts.', votes: 3 },
];
module.exports = { SAMPLE, ITEMS };
