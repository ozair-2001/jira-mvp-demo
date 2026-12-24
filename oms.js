// What the XStak OMS offers, as seen in the live OMS menus (December 2026).
// The ticket areas, page lists, help articles and the demo OMS screens all come from this file,
// so when the OMS changes, this is the only place to update.
'use strict';

// Every page in the OMS sidebar. area = the ticket area a problem on that page belongs to.
const ORDER_COLUMNS = ['Order ID', 'Platform', 'Name', 'Shipping City'];
const PAGES = [
  { name: 'Home', area: 'orders' },
  { name: 'Sales Information', group: 'Dashboard', area: 'reports',
    tabs: ['Overview', 'In Pipeline', 'Lost Revenue', 'Returned Revenue', 'Inventory', 'Returned Reasons', 'Cancel Reasons', 'Others'],
    actions: ['Download SLA Report'], cards: ['Active Locations', 'Active SKUs', 'National Sales', 'International Sales', 'Orders', 'Units Sold'] },
  { name: 'Analytics Dashboard', group: 'Dashboard', area: 'reports',
    cards: ['Top Cities by Returns', 'Top Cities by Dispatch', 'Top Couriers by Bookings', 'Returns by Couriers', 'Order Status by Couriers', 'Courier-wise Receivable Report'] },
  { name: 'Order Management', group: 'Orders', area: 'orders',
    tabs: ['All Orders', 'Pending Orders', 'Assign Location', 'Courier Booking', 'Awaiting Approval', 'Pending Pickup', 'Dispatched', 'Delivered', 'Return In Transit',
      'Return Verification', 'Return Accepted', 'Pending Refund Orders', 'Refunded Orders', 'Cancel Orders', 'Archive Orders'],
    actions: ['Bulk Actions', 'Create Order', 'Export Orders', 'Filters'], columns: [...ORDER_COLUMNS, 'Location', 'Courier', 'Tracking Number', 'Delivery Type', 'Amount'] },
  { name: 'Return/Exchange Management', group: 'Orders', area: 'returns',
    tabs: ['Delivered', 'Return Requested', 'Return In Transit', 'Return Verification', 'Return Accepted'],
    actions: ['Bulk Actions', 'Upload Actions', 'Export Orders', 'Filters'], columns: [...ORDER_COLUMNS, 'Number', 'Tracking Number', 'MOP', 'Date', 'Return/Exchange'] },
  { name: 'In-Store Pickup', group: 'Orders', area: 'orders',
    tabs: ['All Orders', 'Store Preparing', 'Ready for Customer', 'Picked By Customer', 'Cancelled'],
    actions: ['Bulk Actions', 'Export Orders', 'Filters'], columns: [...ORDER_COLUMNS, 'Location', 'Delivery Type', 'Amount', 'Payment Status', 'Date'] },
  { name: 'Shipper Advice', group: 'Orders', area: 'courier',
    actions: ['Bulk Actions', 'Export Orders', 'Filters'], columns: ['Order ID', 'Name', 'Phone Number', 'Courier', 'Tracking Number', 'Action', 'Shipper Remarks', 'Rider Remarks', 'Amount'] },
  { name: 'Price & Quantity Update', group: 'Inventory Management', area: 'inventory',
    tabs: ['Upload File', 'Price Update Status', 'Location Inventory Update Status', 'Sales Channel Update Status'], fields: ['Price Upload or Quantity Upload', 'Select Currency', 'Select a file (.xlsx, up to 10MB)'] },
  { name: 'Sync POS', group: 'Inventory Management', area: 'inventory', fields: ['SKU Mapping', 'Enable Pos Sync', 'Product, Inventory or Price'] },
  { name: 'Cluster Management', group: 'Inventory Management', area: 'inventory', actions: ['Add Cluster'], cards: ['Clusters', 'Locations', 'Ecom Sales Channels'] },
  { name: 'Communications', area: 'messages', tabs: ['Communication Type', 'Plans', 'Settings'], actions: ['Add Provider'], columns: ['Event Code', 'Variations', 'Status', 'Action'],
    rows: ['Order Verification', 'Order Confirmation', 'Order Splitting', 'Order Delivered', 'Order Cancellation', 'Order Dispatch', 'Pickup From Store', 'Picked By Customer', 'Order Refund', 'Shipper Advice', 'Address Verification'] },
  { name: 'Reports', area: 'reports', cards: ['Order Dump', 'Inventory Dump', 'SKU Sold Dump', 'Detailed SKU report', 'Replenishment report', 'Sales Report', 'Order List',
    'Unified Transactions Report', 'Fulfillment Turnaround Report', 'Financial Information Report', 'Airway Bill and Performa Invoice Downloader'] },
  { name: 'Product Listing', group: 'PIM', area: 'products', actions: ['Export Products'], columns: ['Product Image', 'Product Name', 'Variants', 'Compare at Price', 'Selling Price', 'Status', 'Sync Status'] },
  { name: 'Custom Fields/DropDowns', group: 'PIM', area: 'products', tabs: ['Custom Fields', 'Custom Dropdowns'], columns: ['Name', 'Actions'] },
  { name: 'Attribute Sets', group: 'PIM', area: 'products', columns: ['Name', 'Actions'] },
  { name: 'Categories', group: 'PIM', area: 'products', columns: ['Category Name', 'Actions'] },
  { name: 'Bundle', group: 'PIM', area: 'products', columns: ['Name', 'Price', 'Action'] },
  { name: 'Collections', group: 'PIM', area: 'products', columns: ['Name', 'Collection Type', 'Actions'] },
  { name: 'SKU Search', group: 'Utilities', area: 'inventory', fields: ['Search SKU'] },
  { name: 'Sync Missing Order', group: 'Utilities', area: 'orders', fields: ['Order Id or Custom Date'] },
  { name: 'Bulk Process Jobs', group: 'Utilities', area: 'orders', columns: ['Job Id', 'Status', 'Job Count', 'Email', 'Create Date', 'Order IDs', 'Package Slip'] },
  { name: 'Blacklist Management', group: 'Utilities', area: 'orders', tabs: ['Rules', 'Blacklisted Customers'],
    cards: ['COD Cancelled orders: lifetime', 'COD Cancelled orders: in a window', 'COD Failed deliveries: lifetime', 'COD Failed deliveries: in a window', 'COD Failed deliveries: from a date', 'Concurrent COD orders', 'COD Failed delivery ratio'] },
  { name: 'General', group: 'Settings', area: 'settings', cards: ['Additional Brand Details', 'Tax Percentage', 'Duplicate Filter', 'Fraud Filter', 'Global Courier Remarks', 'Packaging Slip Template', 'RMA Settings'] },
  { name: 'Sales Channels', group: 'Settings', area: 'settings', actions: ['Add Bulk Channels', 'Configure New Channel'], cards: ['Shopify', 'Daraz', 'WooCommerce'] },
  { name: 'Locations', group: 'Settings', area: 'settings', actions: ['Generate OutFinal', 'Add New Location'], columns: ['ID', 'Name', 'Cluster Name', 'City', 'Location Code', 'Enable', 'Online', 'Fulfillment', 'Action'] },
  { name: 'Tags Management', group: 'Settings', area: 'settings', actions: ['Add New Tag', 'Delete Tags'], columns: ['All Tags'] },
  { name: 'Order Assigning Rules', group: 'Settings', area: 'settings', tabs: ['Auto Assigning/Splitting Rules', 'Shipping Country', 'Shipping City', 'Plain Rules'], actions: ['Add New Rule'], columns: ['Rule'] },
  { name: 'Delivery Promise', group: 'Settings', area: 'settings', columns: ['Delivery Service', 'Fulfillment Location', 'Country', 'Origin - (City)', 'Destination - (Area)', 'Estimated Time', 'Cost', 'Action'] },
  { name: 'User Management', group: 'Settings', area: 'access', actions: ['Create New User'], columns: ['Sr.No', 'Name', 'UserName/Email', 'Role', 'Status', 'Manage'] },
];

// Ticket areas and request types. kind: problem | urgent | question | feature.
// words = used to guess the area from what the merchant typed in search.
// pages = extra pages to offer for an area, on top of the ones whose area matches.
const CATEGORIES = [
  { id: 'urgent', kind: 'urgent', label: 'All orders stopped', desc: 'Urgent: skip the queue', example: 'e.g. No new orders have come into the OMS since 9 am' },
  { id: 'orders', kind: 'problem', label: 'Orders', desc: 'Missing orders, wrong status, editing, splitting, store pickup', example: 'e.g. Shopify orders are not showing in the OMS since this morning',
    words: ['order', 'status', 'split', 'cancel', 'pickup', 'blacklist', 'missing', 'edit'], pages: [] },
  { id: 'courier', kind: 'problem', label: 'Couriers & shipping', desc: 'Booking failed, tracking, city mapping, packaging slips, Shipper Advice', example: 'e.g. Courier booking fails for orders to one city',
    words: ['courier', 'booking', 'booked', 'tracking', 'shipping', 'shipper', 'slip', 'airway', 'dispatch', 'deliver', 'rider'], pages: ['Order Management', 'Bulk Process Jobs', 'General'] },
  { id: 'returns', kind: 'problem', label: 'Returns & refunds', desc: 'Returns, exchanges, return verification, pending refunds', example: 'e.g. A returned order is stuck in Return Verification',
    words: ['return', 'refund', 'exchange', 'rma'], pages: ['Order Management'] },
  { id: 'inventory', kind: 'problem', label: 'Inventory & prices', desc: 'Stock or price not updating, failed uploads, Sync POS, clusters', example: 'e.g. Quantity upload finished but stock did not change on Shopify',
    words: ['stock', 'inventory', 'quantity', 'price', 'pos', 'cluster', 'sku', 'barcode', 'upload'], pages: ['Locations'] },
  { id: 'products', kind: 'problem', label: 'Products (PIM)', desc: 'Product listing, categories, bundles, collections, attributes', example: 'e.g. New products are missing from Product Listing',
    words: ['product', 'pim', 'categor', 'bundle', 'collection', 'attribute', 'catalog'], pages: [] },
  { id: 'settings', kind: 'problem', label: 'Sales channels & settings', desc: 'Connecting a channel, locations, tags, assigning rules, delivery promise', example: 'e.g. New sales channel will not connect',
    words: ['channel', 'shopify', 'daraz', 'woocommerce', 'magento', 'connect', 'location', 'tag', 'rule', 'setting', 'promise'], pages: [] },
  { id: 'messages', kind: 'problem', label: 'Customer messages', desc: 'Email, WhatsApp, SMS and IVR messages about orders', example: 'e.g. Customers are not getting the Order Dispatch message',
    words: ['whatsapp', 'sms', 'email', 'ivr', 'message', 'notification', 'template', 'communication'], pages: [] },
  { id: 'reports', kind: 'problem', label: 'Reports & dashboards', desc: 'Wrong numbers, missing data, downloads not working', example: 'e.g. Order Dump is missing some orders from yesterday',
    words: ['report', 'dump', 'dashboard', 'export', 'download', 'analytics', 'figure'], pages: [] },
  { id: 'access', kind: 'problem', label: 'Users & access', desc: 'Adding users, roles, brand access, log-in problems', example: 'e.g. New user cannot see our brand after logging in', team: 'OMS support',
    words: ['user', 'role', 'access', 'permission', 'login', 'log in', 'password', 'staff', 'admin'], pages: [] },
  { id: 'question', kind: 'question', label: 'General question', desc: 'How do I set something up?', example: 'e.g. How do I set order assigning rules by city?', team: 'OMS support' },
  { id: 'feature', kind: 'feature', label: 'Request a feature or integration', desc: 'A new courier, sales channel or report', example: 'e.g. Add a new courier to our account' },
];

// Help articles. Steps only describe what is on the OMS screen.
const KB = [
  { title: 'An order is missing from the OMS', page: 'Sync Missing Order', words: ['order', 'missing', 'sync', 'syncing', 'shopify', 'daraz', 'website', 'showing'],
    steps: ['Open Utilities > Sync Missing Order.', 'Keep "Order Id" selected and enter the order ID, or choose "Custom Date".', 'Click Send Request.', 'Check Orders > Order Management > All Orders for the order.'] },
  { title: 'Find an order and see its stage', page: 'Order Management', words: ['order', 'status', 'find', 'stage', 'stuck', 'pending', 'search'],
    steps: ['Open Orders > Order Management.', 'Use "Search By" to pick what to search on, then enter it.', 'The tabs show the stage: Pending Orders, Assign Location, Courier Booking, Awaiting Approval, Pending Pickup, Dispatched, Delivered and so on.', 'Use Filters to narrow by date, location, courier, tag or sales channel.'] },
  { title: 'What to check when a courier booking fails', page: 'Order Management', words: ['courier', 'booking', 'failed', 'city', 'tracking', 'booked', 'shipping'],
    steps: ['Open Orders > Order Management > Courier Booking and find the order.', 'Check the shipping city, address and phone number for mistakes.', 'If it still fails, report it under "Couriers & shipping" with the order ID, courier name and the error you see.'] },
  { title: 'Reply to a courier about a failed delivery', page: 'Shipper Advice', words: ['shipper', 'advice', 'delivery', 'failed', 'rider', 'remarks', 'courier'],
    steps: ['Open Orders > Shipper Advice.', 'Find the order and read the Rider Remarks.', 'Choose an Action, add your Shipper Remarks and click Save.'] },
  { title: 'Follow a return or exchange', page: 'Return/Exchange Management', words: ['return', 'exchange', 'refund', 'rma'],
    steps: ['Open Orders > Return/Exchange Management.', 'The tabs show the stage: Return Requested, Return In Transit, Return Verification, Return Accepted.', 'Orders waiting for a refund are in Order Management > Pending Refund Orders.'] },
  { title: 'Update prices or stock in bulk', page: 'Price & Quantity Update', words: ['price', 'stock', 'quantity', 'inventory', 'bulk', 'upload', 'update'],
    steps: ['Open Inventory Management > Price & Quantity Update.', 'Choose Price Upload or Quantity Upload and download the sample file.', 'Fill it in and upload it. Only .xlsx files up to 10MB are accepted.', 'Check the result in the status tabs on the same page.'] },
  { title: 'See why a price or stock upload failed', page: 'Price & Quantity Update', words: ['upload', 'failed', 'price', 'stock', 'quantity', 'error', 'updating', 'inventory'],
    steps: ['Open Inventory Management > Price & Quantity Update.', 'Open Price Update Status or Location Inventory Update Status.', 'Read the Reason column and download the Error File for the rows that failed.'] },
  { title: 'Pull products, stock or prices from your POS', page: 'Sync POS', words: ['pos', 'sync', 'fetch', 'stock', 'inventory'],
    steps: ['Open Inventory Management > Sync POS.', 'Turn on Enable Pos Sync.', 'Choose Product, Inventory or Price, pick the date and click Fetch.'] },
  { title: 'Check whether a product has synced', page: 'Product Listing', words: ['product', 'sync', 'pim', 'listing', 'shopify', 'catalog'],
    steps: ['Open PIM > Product Listing.', 'Search for the product by name.', 'Look at the Status and Sync Status columns.'] },
  { title: 'Connect a new sales channel', page: 'Sales Channels', words: ['channel', 'connect', 'shopify', 'daraz', 'woocommerce', 'magento', 'amazon', 'salla', 'zid', 'store'],
    steps: ['Open Settings > Sales Channels.', 'Click Configure New Channel.', 'Pick your platform, for example Shopify, Daraz, WooCommerce, Magento, Amazon, BigCommerce, Salla, Zid or YouCan, and fill in its details.'] },
  { title: 'Set rules for which location gets an order', page: 'Order Assigning Rules', words: ['assign', 'location', 'rule', 'split', 'splitting', 'auto'],
    steps: ['Open Settings > Order Assigning Rules.', 'Check the rules already there for the shipping country or city.', 'Click Add New Rule, or Add Bulk Rules to upload many at once.'] },
  { title: 'Set up customer messages for order updates', page: 'Communications', words: ['whatsapp', 'email', 'sms', 'ivr', 'message', 'notification', 'customer', 'template'],
    steps: ['Open Communications > Communication Type.', 'Pick SMS, Email, WhatsApp or IVR. Only the ones set up for your brand can be selected.', 'Find the event, for example Order Dispatch, and click View & Edit.'] },
  { title: 'Download an order, stock or sales report', page: 'Reports', words: ['report', 'dump', 'export', 'download', 'sales', 'data'],
    steps: ['Open Reports.', 'Choose the report, for example Order Dump, Inventory Dump, SKU Sold Dump or Sales Report.', 'Click Explore.'] },
  { title: 'Add a user to the OMS', page: 'User Management', words: ['user', 'add', 'staff', 'access', 'role', 'permission', 'invite', 'team', 'admin'],
    steps: ['Open Settings > User Management.', 'Click Create New User.', 'Choose the roles, enter the name, email and phone, and select the OE locations they can use.', 'Click Submit.'] },
  { title: 'Block customers who keep cancelling COD orders', page: 'Blacklist Management', words: ['blacklist', 'block', 'cod', 'cancel', 'fraud', 'fake'],
    steps: ['Open Utilities > Blacklist Management.', 'Under Rules, pick a rule, for example "COD Cancelled orders".', 'Turn it on, fill in its settings and click Save.'] },
];
const POPULAR = ['Order missing', 'Courier booking failed', 'Stock not updating', 'Add a user'];

const pathOf = (p) => (p.group ? `${p.group} > ${p.name}` : p.name);
// Pages a merchant can pick for an area: its own pages, plus the related ones.
function pagesFor(category) {
  const all = PAGES.filter((p) => p.name !== 'Home');
  if (category.kind !== 'problem') return all.map(pathOf);
  return all.filter((p) => p.area === category.id || category.pages.includes(p.name)).map(pathOf);
}

module.exports = { PAGES, CATEGORIES, KB, POPULAR, pathOf, pagesFor };
