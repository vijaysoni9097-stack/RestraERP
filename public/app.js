const state = { orders: [], menu: [], inventory: [], suppliers: [], customers: [], reservations: [], staff: [], purchaseOrders: [], settings: {}, view: 'overview', category: 'All items', cart: [], table: '04', filter: 'All orders', network: null, pendingOrderKey: '' };
const money = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);
const safe = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const subtotal = order => order.items.reduce((sum, item) => sum + item.price * item.qty, 0);
const total = order => Number(order.grandTotal ?? subtotal(order));
const labels = { new: 'New', preparing: 'Preparing', ready: 'Ready', served: 'Served' };
const viewNames = { overview: 'Overview', counter: 'Point of sale', floor: 'Floor & tables', reservations: 'Reservations', kitchen: 'Kitchen display', billing: 'Bills & payments', menu: 'Menu & pricing', inventory: 'Inventory', purchasing: 'Purchasing', customers: 'Customers', staff: 'Staff & shifts', reports: 'Reports', settings: 'Settings' };
const foodEmoji = { 'Paneer Tikka': '🍢', 'Butter Chicken': '🍛', 'Dal Makhani': '🥘', 'Garlic Naan': '🫓', 'Jeera Rice': '🍚', 'Masala Chai': '☕', 'Gulab Jamun': '🍮', 'Mango Lassi': '🥭' };
let toastTimer;
function shareOrigin() {
  const loopback = ['127.0.0.1', 'localhost'].includes(location.hostname);
  const address = state.network?.addresses?.[0];
  return loopback && address ? `http://${address}:${state.network.port}` : location.origin;
}

async function api(path, options = {}) {
  const response = await fetch(path, { headers: { 'content-type': 'application/json' }, ...options });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Something went wrong');
  return body;
}
function flash(message) {
  const element = document.querySelector('#toast'); element.textContent = message; element.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => element.classList.remove('show'), 2500);
}
function moneySummary(orders) { return orders.reduce((sum, order) => sum + total(order), 0); }
function setView(view) {
  state.view = view;
  document.querySelectorAll('[data-view]').forEach(button => button.classList.toggle('active', button.dataset.view === view));
  document.querySelector('#crumb-current').textContent = viewNames[view];
  render();
}
function render() {
  const open = state.orders.filter(order => !order.paid);
  const activeKitchen = state.orders.filter(order => ['new', 'preparing'].includes(order.status));
  const outlet = document.querySelector('#outlet-name'); if (outlet && state.settings.restaurantName) outlet.textContent = state.settings.restaurantName;
  const locationLabel = document.querySelector('#outlet-location'); if (locationLabel && state.settings.outletName) locationLabel.textContent = state.settings.outletName;
  if (state.settings.restaurantName) document.title = `${state.settings.restaurantName} · Kavora`;
  document.querySelector('#counter-count').textContent = open.length;
  document.querySelector('#kitchen-count').textContent = activeKitchen.length;
  const target = document.querySelector('#view');
  target.dataset.view = state.view;
  target.innerHTML = ({ overview: renderOverview, counter: renderCounter, floor: renderFloor, reservations: renderReservations, kitchen: renderKitchen, billing: renderBilling, menu: renderMenu, inventory: renderInventory, purchasing: renderPurchasing, customers: renderCustomers, staff: renderStaff, reports: renderReports, settings: renderSettings }[state.view] || renderOverview)();
  bindViewActions();
}
function heading(eyebrow, title, description, action = '') {
  return `<div class="page-heading"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p>${description}</p></div><div class="heading-actions">${action}</div></div>`;
}
function renderOverview() {
  const today = state.orders;
  const open = today.filter(order => !order.paid);
  const prep = today.filter(order => ['new', 'preparing'].includes(order.status));
  const revenue = moneySummary(today.filter(order => order.paid));
  const date = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  const hour = new Date().getHours(); const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const restaurant = safe(state.settings.restaurantName || 'The Saffron Table');
  return `${heading('SERVICE OVERVIEW', `${greeting}, Arjun`, `Here’s what’s happening at ${restaurant} today.`, `<span class="date-pill">◷ &nbsp;${date}</span><button class="primary-button" data-go="counter">＋ &nbsp; New order</button>`)}
    <div class="stats-grid">
      ${statCard('Today’s sales', money(revenue), '<span class="positive">● Live</span> &nbsp; Paid bills', '₹')}
      ${statCard('Open orders', open.length, 'Across dine-in & takeaway', '≋')}
      ${statCard('In the kitchen', prep.length, 'Waiting or being prepared', '♨', true)}
      ${statCard('Avg. order value', today.length ? money(Math.round(moneySummary(today) / today.length)) : '₹0', 'Based on today’s orders', '↗')}
    </div>
    <div class="dashboard-grid overview-grid">
      <section class="panel live-orders-panel" aria-labelledby="live-orders-title"><div class="panel-head"><div><div class="panel-title" id="live-orders-title">Live orders <span class="panel-count">${open.length} open</span></div><div class="panel-subtitle">Your counter, kitchen and billing at a glance</div></div><button class="text-action" data-go="billing">View all &nbsp; →</button></div><div class="order-table-wrap" tabindex="0" role="region" aria-label="Recent orders">${renderOrderTable(today.slice(0, 6))}</div><div class="panel-foot"><span class="live-dot" aria-hidden="true"></span>Updates automatically as service moves</div></section>
      <div class="overview-side">
        <section class="panel kitchen-pulse-panel" aria-labelledby="kitchen-pulse-title"><div class="panel-head"><div><div class="panel-title" id="kitchen-pulse-title">Kitchen pulse <span class="panel-count warm">${prep.length}</span></div><div class="panel-subtitle">Waiting & in preparation</div></div><button class="text-action" data-go="kitchen">Open &nbsp; →</button></div><div class="order-list">${prep.length ? prep.slice(0, 4).map(order => miniOrder(order)).join('') : '<div class="empty-hint">The kitchen is all caught up ✨</div>'}</div></section>
        <section class="panel shortcuts-panel" aria-labelledby="shortcuts-title"><div class="panel-head"><div class="panel-title" id="shortcuts-title">Quick actions</div><span class="shortcut-caption">KEEP SERVICE MOVING</span></div><div class="quick-actions"><button class="quick-action" data-go="counter"><span aria-hidden="true">＋</span><span><strong>Start an order</strong><small>Open the counter</small></span><b aria-hidden="true">↗</b></button><button class="quick-action" data-go="kitchen"><span aria-hidden="true">♨</span><span><strong>Kitchen display</strong><small>Manage preparation</small></span><b aria-hidden="true">↗</b></button><button class="quick-action" data-go="billing"><span aria-hidden="true">▤</span><span><strong>Take a payment</strong><small>Close an open bill</small></span><b aria-hidden="true">↗</b></button></div></section>
      </div>
    </div>`;
}
function statCard(name, value, foot, icon, orange = false) { return `<div class="stat-card"><div class="stat-top">${name}<span class="stat-icon ${orange ? 'orange' : ''}">${icon}</span></div><div class="stat-value">${value}</div><div class="stat-foot">${foot}</div></div>`; }
function renderOrderTable(orders) {
  if (!orders.length) return '<div class="empty-hint">No orders yet. Start one at the counter.</div>';
  return `<table class="order-table"><thead><tr><th>Order</th><th>Table / type</th><th>Items</th><th>Status</th><th>Total</th></tr></thead><tbody>${orders.map(order => `<tr><td class="order-id">${safe(order.number)}</td><td class="table-name">${safe(order.label)}</td><td>${order.items.reduce((sum, item) => sum + item.qty, 0)} items</td><td><span class="status ${order.paid ? 'paid' : order.status}">${order.paid ? 'Paid' : labels[order.status]}</span></td><td class="order-total">${money(total(order))}</td></tr>`).join('')}</tbody></table>`;
}
function miniOrder(order) { return `<div class="mini-order"><div class="order-type-icon">♨</div><div class="mini-order-main"><strong>${safe(order.number)} · ${safe(order.label)}</strong><small>${order.items.reduce((sum, item) => sum + item.qty, 0)} items &nbsp;·&nbsp; ${elapsed(order.createdAt)}</small></div><span class="mini-order-total">${money(total(order))}</span></div>`; }
function modulePanel(title, subtitle, content, action = '') {
  return `<section class="panel module-panel"><div class="panel-head"><div><div class="panel-title">${title}</div><div class="panel-subtitle">${subtitle}</div></div>${action}</div>${content}</section>`;
}
function renderFloor() {
  const tables = Array.from({ length: 12 }, (_, index) => {
    const code = String(index + 1).padStart(2, '0');
    const order = state.orders.find(item => (item.table === `T-${code}` || item.table === code) && !item.paid);
    const busy = Boolean(order);
    const seats = [2, 4, 4, 2, 6, 2, 4, 4, 6, 2, 4, 2][index];
    return `<button class="floor-table ${busy ? 'occupied' : 'available'}" data-table="${code}"><span class="table-surface"><b>T${code}</b><small>${seats} seats</small></span><strong>${busy ? safe(order.status === 'ready' ? 'Ready to serve' : order.status === 'new' ? 'Order placed' : 'Preparing') : 'Available'}</strong>${busy ? `<small>${safe(order.number)} · ${money(total(order))}</small>` : '<small>Seat guests</small>'}</button>`;
  }).join('');
  const occupied = new Set(state.orders.filter(order => !order.paid && order.table !== 'Takeaway').map(order => order.table)).size;
  return `${heading('FRONT OF HOUSE', 'Floor & tables', 'Track covers and active service across the dining room.', '<div class="screen-tabs"><button class="active">Main dining</button><button>Patio</button><button>＋ Add area</button></div>')}<div class="floor-legend"><span><i class="legend-dot available-dot"></i>Available</span><span><i class="legend-dot occupied-dot"></i>Occupied</span><span class="floor-summary"><b>${occupied}</b> occupied of 12 tables</span></div><div class="floor-grid">${tables}</div>`;
}
function renderReservations() {
  const reservations = [...state.reservations].sort((a, b) => new Date(a.date) - new Date(b.date));
  const rows = reservations.map(item => `<div class="reservation-row"><div class="manage-name"><strong>${safe(item.guest)}</strong><small>${safe(item.phone || 'No contact')} · ${item.partySize} guests</small></div><span>${new Date(item.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span><span>${safe(item.table || 'Not assigned')}</span><span class="status ${item.status === 'Seated' ? 'ready' : item.status === 'Cancelled' ? 'served' : 'preparing'}">${safe(item.status)}</span><div class="reservation-actions"><button data-edit="reservations:${item.id}">Edit</button>${item.status !== 'Seated' && item.status !== 'Cancelled' ? `<button data-reservation="${item.id}" data-next="Seated">Seat</button><button data-reservation="${item.id}" data-next="Cancelled">Cancel</button>` : ''}</div></div>`).join('');
  const active = reservations.filter(item => !['Cancelled', 'Seated'].includes(item.status)).length;
  return `${heading('FRONT OF HOUSE', 'Reservations', 'Prepare for upcoming guests and manage your waitlist.', '<button class="primary-button" data-new="reservations">＋ &nbsp; Add reservation</button>')}<div class="module-stats"><div><span>Today’s bookings</span><strong>${reservations.length}</strong></div><div><span>Expected guests</span><strong>${reservations.reduce((sum, item) => sum + Number(item.partySize || 0), 0)}</strong></div><div><span>Still expected</span><strong>${active}</strong></div></div>${modulePanel('Today’s reservations', 'Guest arrivals for today', `<div class="reservation-list"><div class="reservation-row reservation-head"><span>GUEST</span><span>ARRIVAL</span><span>TABLE</span><span>STATUS</span><span></span></div>${rows || '<div class="empty-hint">No reservations for today.</div>'}</div>`)}`;
}
function renderMenu() {
  const rows = state.menu.map(item => `<div class="manage-row"><span class="food-thumb">${foodEmoji[item.name] || '🍽️'}</span><div class="manage-name"><strong>${safe(item.name)}</strong><small>${safe(item.category)} · Kitchen</small></div><button class="availability ${item.active === false ? 'unavailable' : ''}" data-menu-active="${item.id}"><i></i>${item.active === false ? 'Unavailable' : 'Available'}</button><button class="manage-price price-button" data-edit="menu:${item.id}">${money(item.price)}</button></div>`).join('');
  return `${heading('CATALOGUE', 'Menu & pricing', 'Manage the dishes your team can sell and send to the kitchen.', '<button class="subtle-button">Manage categories</button><button class="primary-button" data-new="menu">＋ &nbsp; Add menu item</button>')}<div class="module-stats"><div><span>Menu items</span><strong>${state.menu.length}</strong></div><div><span>Categories</span><strong>${new Set(state.menu.map(item => item.category)).size}</strong></div><div><span>Available today</span><strong>${state.menu.filter(item => item.active !== false).length}</strong></div></div>${modulePanel('Active menu', 'Items currently available for this service', `<div class="manage-list">${rows}</div>`)}`;
}
function renderInventory() {
  const rows = state.inventory.map(item => `<div class="inventory-row"><div><strong>${safe(item.name)}</strong><small>${safe(item.category)} · ${money(item.unitCost)} / ${safe(item.unit)}</small></div><span class="stock-meter"><i style="width:${Math.min(100, Number(item.quantity) / (Number(item.minimum) * 2 || 1) * 100)}%" class="${Number(item.quantity) < Number(item.minimum) ? 'low' : ''}"></i></span><strong>${item.quantity} ${safe(item.unit)}</strong><span class="stock-state ${Number(item.quantity) < Number(item.minimum) ? 'low-state' : ''}">${Number(item.quantity) < Number(item.minimum) ? 'Low stock' : 'In stock'}</span></div>`).join('');
  const low = state.inventory.filter(item => Number(item.quantity) < Number(item.minimum)).length;
  const value = state.inventory.reduce((sum, item) => sum + Number(item.quantity) * Number(item.unitCost), 0);
  return `${heading('BACK OF HOUSE', 'Inventory', 'Keep ingredients, stock levels and kitchen availability in view.', '<button class="subtle-button" data-stock-count>Stock count</button><button class="primary-button" data-new="inventory">＋ &nbsp; Add ingredient</button>')}<div class="module-stats"><div><span>Tracked ingredients</span><strong>${state.inventory.length}</strong></div><div><span>Need replenishment</span><strong class="metric-warn">${low}</strong></div><div><span>Estimated stock value</span><strong>${money(value)}</strong></div></div>${modulePanel('Ingredient stock', 'Current on-hand quantities · Main kitchen', `<div class="inventory-list">${rows || '<div class="empty-hint">Add an ingredient to begin tracking stock.</div>'}</div>`)}`;
}
function renderPurchasing() {
  const supplierRows = state.suppliers.map(item => `<div class="supplier-row"><span class="supplier-mark">${safe(item.name.split(/\s+/).slice(0, 2).map(word => word[0]).join(''))}</span><div class="manage-name"><strong>${safe(item.name)}</strong><small>${safe(item.category)}</small></div><span class="supplier-due">${safe(item.contact || 'Contact not set')}</span><button class="row-more" data-edit="suppliers:${item.id}" aria-label="Edit supplier">✎</button></div>`).join('');
  const orderRows = state.purchaseOrders.map(order => `<div class="purchase-row"><strong>${safe(order.id.slice(0, 8))}</strong><span>${safe(order.supplier)}</span><span>${new Date(order.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span><span class="status ${order.status === 'Received' ? 'ready' : 'preparing'}">${safe(order.status)}</span></div>`).join('');
  return `${heading('PROCUREMENT', 'Purchasing', 'Manage supplier relationships and incoming stock.', '<button class="subtle-button" data-new="suppliers">＋ &nbsp; Add supplier</button><button class="primary-button" data-new="purchase-orders">＋ &nbsp; New purchase order</button>')}<div class="dashboard-grid management-grid">${modulePanel('Recent purchase orders', 'Receiving and supplier invoices', `<div class="purchase-list"><div class="purchase-row purchase-head"><span>REFERENCE</span><span>SUPPLIER</span><span>DATE</span><span>STATUS</span></div>${orderRows || '<div class="empty-hint">No purchase orders recorded.</div>'}</div>`)}${modulePanel('Suppliers', `${state.suppliers.length} active supplier records`, `<div class="supplier-list">${supplierRows || '<div class="empty-hint">No suppliers added.</div>'}</div>`, '<button class="text-action" data-new="suppliers">＋ Add supplier</button>')}</div>`;
}
function renderCustomers() {
  const rows = state.customers.map(item => `<div class="customer-row"><span class="customer-avatar">${safe(item.name.split(/\s+/).slice(0, 2).map(word => word[0]).join(''))}</span><div class="manage-name"><strong>${safe(item.name)}</strong><small>${safe(item.segment || 'Guest')} · ${safe(item.phone || 'No phone')}</small></div><span class="customer-visits">${item.visits || 0} visits</span><button class="row-more" data-edit="customers:${item.id}" aria-label="Edit customer">✎</button></div>`).join('');
  return `${heading('GUEST RELATIONSHIPS', 'Customers', 'Recognise regular guests and keep their preferences close.', '<button class="primary-button" data-new="customers">＋ &nbsp; Add customer</button>')}<div class="module-stats"><div><span>Guest profiles</span><strong>${state.customers.length}</strong></div><div><span>Returning guests</span><strong>${state.customers.filter(item => Number(item.visits) > 1).length}</strong></div><div><span>Average spend</span><strong>₹ 1,180</strong></div></div>${modulePanel('Guest profiles', 'Guest details from recent restaurant visits', `<div class="customer-list">${rows || '<div class="empty-hint">No guest profiles yet.</div>'}</div>`)}`;
}
function renderStaff() {
  const rows = state.staff.map(item => `<div class="staff-row"><span class="customer-avatar">${safe(item.name.split(/\s+/).slice(0, 2).map(word => word[0]).join(''))}</span><div class="manage-name"><strong>${safe(item.name)}</strong><small>${safe(item.role)}</small></div><button class="staff-shift ${item.active ? 'working' : ''}" data-staff-toggle="${item.id}">${item.active ? 'On shift' : 'Off shift'}</button><button class="row-more" data-edit="staff:${item.id}" aria-label="Edit staff member">✎</button></div>`).join('');
  return `${heading('TEAM', 'Staff & shifts', 'See who is working and keep service roles organised.', '<button class="subtle-button">Shift schedule</button><button class="primary-button" data-new="staff">＋ &nbsp; Add staff member</button>')}<div class="module-stats"><div><span>Team members</span><strong>${state.staff.length}</strong></div><div><span>On shift now</span><strong>${state.staff.filter(item => item.active).length}</strong></div><div><span>Current shift</span><strong>Lunch service</strong></div></div>${modulePanel('Today’s team', 'Lunch service · 11:00 am – 4:00 pm', `<div class="staff-list">${rows || '<div class="empty-hint">Add staff members to manage shifts.</div>'}</div>`)}`;
}
function renderReports() {
  const now = new Date();
  const daily = Array.from({ length: 7 }, (_, index) => { const date = new Date(now); date.setHours(0, 0, 0, 0); date.setDate(now.getDate() - (6 - index)); return { date, sales: 0 }; });
  for (const order of state.orders.filter(item => item.paid)) { const date = new Date(order.createdAt); const bucket = daily.find(item => item.date.toDateString() === date.toDateString()); if (bucket) bucket.sales += total(order); }
  const maxSales = Math.max(1, ...daily.map(item => item.sales));
  const paidOrders = state.orders.filter(order => order.paid);
  const average = paidOrders.length ? Math.round(moneySummary(paidOrders) / paidOrders.length) : 0;
  const itemTotals = new Map();
  for (const order of state.orders) for (const item of order.items) { const current = itemTotals.get(item.name) || { quantity: 0, amount: 0 }; current.quantity += item.qty; current.amount += item.qty * item.price; itemTotals.set(item.name, current); }
  const topItems = [...itemTotals.entries()].sort((a, b) => b[1].quantity - a[1].quantity).slice(0, 5);
  const chart = daily.map((item, index) => `<div class="chart-column"><div class="chart-bar ${index === daily.length - 1 ? 'today-bar' : ''}" style="height:${Math.max(3, item.sales / maxSales * 100)}%"><span>${item.sales ? money(item.sales) : ''}</span></div><small>${index === daily.length - 1 ? 'Today' : item.date.toLocaleDateString('en-IN', { weekday: 'short' })}</small></div>`).join('');
  const dishes = topItems.map(([name, item], index) => `<div class="top-dish"><span class="rank">${String(index + 1).padStart(2, '0')}</span><strong>${safe(name)}</strong><small>${item.quantity} sold</small><b>${money(item.amount)}</b></div>`).join('');
  return `${heading('BUSINESS INSIGHTS', 'Reports', 'A clear picture of your restaurant’s recent performance.', '<span class="date-pill">Last 7 days</span><button class="subtle-button" data-export>↓ &nbsp; Export CSV</button>')}<div class="stats-grid">${statCard('Net sales', money(moneySummary(paidOrders)), 'Paid bills · last 7 days', '₹')}${statCard('Orders completed', paidOrders.length, 'Payments recorded', '≋')}${statCard('Average order', money(average), 'Across paid orders', '↗')}${statCard('Open bills', state.orders.filter(order => !order.paid).length, 'Awaiting payment', '◷', true)}</div><div class="dashboard-grid report-grid">${modulePanel('Sales by day', 'Paid order totals · Last 7 days', `<div class="chart-wrap"><div class="chart-y"><span>Higher</span><span></span><span></span><span>Lower</span></div><div class="bar-chart">${chart}</div></div>`)}${modulePanel('Top ordered dishes', 'By quantity across all orders', `<div class="top-dishes">${dishes || '<div class="empty-hint">Dish sales will appear when orders are created.</div>'}</div>`)}</div>`;
}
function renderSettings() {
  const settings = state.settings || {};
  return `${heading('WORKSPACE', 'Settings', 'Restaurant profile, service preferences and connected devices.', '<button class="primary-button" data-save-settings>Save changes</button>')}<div class="settings-grid"><section class="panel settings-panel"><div class="panel-head"><div><div class="panel-title">Restaurant profile</div><div class="panel-subtitle">Business details shown across your workspace</div></div></div><div class="settings-fields"><label>RESTAURANT NAME<input data-setting="restaurantName" value="${safe(settings.restaurantName || '')}" /></label><label>OUTLET NAME<input data-setting="outletName" value="${safe(settings.outletName || '')}" /></label><label>PHONE NUMBER<input data-setting="phone" value="${safe(settings.phone || '')}" /></label><label>GSTIN<input data-setting="gstin" value="${safe(settings.gstin || '')}" placeholder="Enter GST registration number" /></label><label>TAX RATE (%)<input data-setting="taxRate" type="number" min="0" max="100" step="0.01" value="${safe(settings.taxRate ?? 5)}" /></label><label class="wide-field">ADDRESS<input data-setting="address" value="${safe(settings.address || '')}" /></label></div><div class="settings-note">The sample tax rate is configurable. Verify your GST treatment and invoice rules with your accountant before using this for live billing.</div></section><section class="panel settings-panel"><div class="panel-head"><div><div class="panel-title">Connected screens</div><div class="panel-subtitle">Devices sharing this restaurant workspace</div></div></div><div class="connection-row"><span class="connection-symbol">▣</span><div class="manage-name"><strong>This desktop · Main counter</strong><small>Primary restaurant workstation</small></div><span class="status ready">Connected</span></div><div class="connection-row"><span class="connection-symbol">♨</span><div class="manage-name"><strong>Kitchen display</strong><small>Shared order and preparation queue</small></div><span class="status ready">Connected</span></div><div class="connection-row"><span class="connection-symbol">▤</span><div class="manage-name"><strong>Cashier terminal</strong><small>Billing and payments</small></div><span class="status ready">Connected</span></div><div class="settings-note">Screens signed into the same workspace see live changes as they happen.</div></section></div>`;
}
function renderLogin(message = '', options = {}) {
  document.querySelector('.app-shell').classList.add('auth-locked');
  const isLocalHost = ['localhost', '127.0.0.1', '::1'].includes(location.hostname);
  const registrationRequired = Boolean(options.registrationRequired);
  const activation = registrationRequired && isLocalHost && Boolean(options.activationRequired);
  const pending = Boolean(options.activationPending);
  const registration = registrationRequired && isLocalHost && !activation;
  const activationForm = activation ? (pending
    ? `<div id="activation-panel"><h1>Enter activation code</h1><p>This computer is registered. Enter the five-digit code supplied by Engineer Square. You can check approval while you wait.</p>${message ? `<div class="login-error">${safe(message)}</div>` : ''}<form id="activation-code-form"><label>FIVE-DIGIT ACTIVATION CODE<input name="code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[1-9][0-9]{4}" minlength="5" maxlength="5" placeholder="12345" required autofocus /></label><button class="primary-button login-submit">Activate this computer &nbsp; →</button></form><button class="login-reset-toggle" type="button" data-check-activation>Check approval status</button></div>`
    : `<div id="activation-panel"><h1>Activate Kavora</h1><p>Register this computer with Engineer Square. An administrator will issue a five-digit code for this installation.</p>${message ? `<div class="login-error">${safe(message)}</div>` : ''}<form id="activation-register-form"><label>YOUR NAME<input name="customerName" autocomplete="name" maxlength="160" required autofocus /></label><label>EMAIL ADDRESS<input name="email" type="email" autocomplete="email" maxlength="200" required /></label><label>PHONE NUMBER · OPTIONAL<input name="phone" type="tel" autocomplete="tel" maxlength="40" /></label><label>RESTAURANT NAME · OPTIONAL<input name="businessName" maxlength="160" /></label><label class="activation-consent"><input name="consent" type="checkbox" required /><span>I agree to share these details, this computer name, a hashed device ID, operating system, app version, and IP address with Engineer Square for activation and support.</span></label><button class="primary-button login-submit">Register this computer &nbsp; →</button></form><small>Internet is needed to register and activate. Kavora works offline after activation until the licence expires.</small></div>`)
    : '';
  document.querySelector('#view').innerHTML = `<div class="login-wrap"><section class="login-card"><img class="login-mark" src="/kavora-emblem.png" alt="Kavora crown and fork emblem" /><div class="eyebrow">KAVORA WORKSPACE</div>${activationForm}${registration ? `<div id="registration-panel"><h1>Create owner account</h1><p>Set up the restaurant owner sign-in for every connected screen.</p>${message ? `<div class="login-error">${safe(message)}</div>` : ''}<form id="register-form"><label>PHONE NUMBER<input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+91 98765 43210" pattern="[+0-9 ()-]{10,20}" required autofocus /></label><label>PASSWORD<input name="password" type="password" autocomplete="new-password" minlength="5" maxlength="128" required /></label><label>CONFIRM PASSWORD<input name="confirmPassword" type="password" autocomplete="new-password" minlength="5" maxlength="128" required /></label><small class="registration-hint">Password must contain at least 5 characters.</small><button class="primary-button login-submit">Create owner account &nbsp; →</button></form></div>` : !activation ? `<div id="signin-panel"><h1>Welcome back</h1><p>${registrationRequired ? 'Create the owner account on the restaurant host computer before signing in here.' : 'Sign in to your restaurant operations workspace.'}</p>${message ? `<div class="login-error">${safe(message)}</div>` : ''}<form id="login-form"><label>USERNAME<input name="user" autocomplete="username" value="${safe(options.username || 'owner')}" required /></label><label>PASSWORD<input name="password" type="password" autocomplete="current-password" required autofocus /></label><button class="primary-button login-submit">Sign in to workspace &nbsp; →</button></form><small>Your restaurant workspace is protected with a private sign-in.</small>${isLocalHost && !registrationRequired ? '<button class="login-reset-toggle" type="button" data-show-reset>Forgot password? Reset it on this computer</button>' : ''}</div>` : ''}${isLocalHost && !registration && !activation ? '<form id="reset-password-form" class="reset-password-form" hidden><h1>Reset owner password</h1><p>This works only from the restaurant host computer.</p><label>NEW PASSWORD<input name="password" type="password" autocomplete="new-password" minlength="5" maxlength="128" required /></label><label>CONFIRM NEW PASSWORD<input name="confirmPassword" type="password" autocomplete="new-password" minlength="5" maxlength="128" required /></label><small>Use at least 5 characters. Resetting signs out every connected screen.</small><div class="reset-actions"><button class="subtle-button" type="button" data-hide-reset>Back to sign in</button><button class="primary-button">Reset password</button></div></form>' : ''}</section></div>`;
  const activationRegistrationForm = document.querySelector('#activation-register-form');
  if (activationRegistrationForm) activationRegistrationForm.addEventListener('submit', async event => {
    event.preventDefault(); const values = Object.fromEntries(new FormData(event.currentTarget)); const button = event.currentTarget.querySelector('button');
    button.disabled = true; button.textContent = 'Registering…';
    try { const result = await api('/api/activation/register', { method: 'POST', body: JSON.stringify({ ...values, consent: values.consent === 'on' }) }); renderLogin(result.message, { registrationRequired: true, activationRequired: true, activationPending: true }); }
    catch (error) { renderLogin(error.message, { registrationRequired: true, activationRequired: true }); }
  });
  const activationCodeForm = document.querySelector('#activation-code-form');
  if (activationCodeForm) activationCodeForm.addEventListener('submit', async event => {
    event.preventDefault(); const code = new FormData(event.currentTarget).get('code'); const button = event.currentTarget.querySelector('button');
    button.disabled = true; button.textContent = 'Verifying code…';
    try { const result = await api('/api/activation/redeem', { method: 'POST', body: JSON.stringify({ code }) }); renderLogin(result.message, { registrationRequired: true, activationRequired: false }); }
    catch (error) { renderLogin(error.message, { registrationRequired: true, activationRequired: true, activationPending: true }); }
  });
  const checkActivation = document.querySelector('[data-check-activation]');
  if (checkActivation) checkActivation.addEventListener('click', async () => {
    checkActivation.disabled = true; checkActivation.textContent = 'Checking…';
    try { const result = await api('/api/activation/status', { method: 'POST', body: '{}' }); renderLogin(result.message, { registrationRequired: true, activationRequired: result.status !== 'activated', activationPending: result.status !== 'activated' }); }
    catch (error) { renderLogin(error.message, { registrationRequired: true, activationRequired: true, activationPending: true }); }
  });
  const registerForm = document.querySelector('#register-form');
  if (registerForm) registerForm.addEventListener('submit', async event => {
    event.preventDefault(); const form = new FormData(event.currentTarget); const button = event.currentTarget.querySelector('button');
    const password = String(form.get('password') || '');
    if (password !== String(form.get('confirmPassword') || '')) { renderLogin('The passwords do not match.', { registrationRequired: true }); return; }
    button.disabled = true; button.textContent = 'Creating account…';
    try {
      const result = await api('/api/register', { method: 'POST', body: JSON.stringify({ phone: form.get('phone'), password }) });
      renderLogin(result.message, { username: result.username });
    } catch (error) { renderLogin(error.message, { registrationRequired: true }); }
  });
  const loginForm = document.querySelector('#login-form');
  if (loginForm) loginForm.addEventListener('submit', async event => {
    event.preventDefault(); const form = new FormData(event.currentTarget); const button = event.currentTarget.querySelector('button');
    const username = String(form.get('user') || '');
    button.disabled = true; button.textContent = 'Signing in…';
    try { await api('/api/login', { method: 'POST', body: JSON.stringify({ user: form.get('user'), password: form.get('password') }) }); await init(); }
    catch (error) { renderLogin(error.message, { username }); }
  });
  const showReset = document.querySelector('[data-show-reset]');
  const resetForm = document.querySelector('#reset-password-form');
  if (showReset && resetForm) {
    showReset.addEventListener('click', () => {
      document.querySelector('#signin-panel').hidden = true;
      resetForm.hidden = false;
      resetForm.querySelector('[name="password"]').focus();
    });
    resetForm.querySelector('[data-hide-reset]').addEventListener('click', () => {
      resetForm.reset(); resetForm.hidden = true; document.querySelector('#signin-panel').hidden = false;
    });
    resetForm.addEventListener('submit', async event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const password = String(form.get('password') || '');
      const confirmation = String(form.get('confirmPassword') || '');
      if (password !== confirmation) { flashResetError('The passwords do not match.'); return; }
      const button = resetForm.querySelector('button[type="submit"], button:not([type])');
      button.disabled = true; button.textContent = 'Resetting…';
      try {
        const result = await api('/api/auth/local-reset', { method: 'POST', body: JSON.stringify({ password }) });
        renderLogin(result.message);
      } catch (error) { flashResetError(error.message); }
      finally { if (button.isConnected) { button.disabled = false; button.textContent = 'Reset password'; } }
    });
  }
}
function flashResetError(message) {
  const form = document.querySelector('#reset-password-form');
  if (!form) return;
  let error = form.querySelector('.login-error');
  if (!error) { error = document.createElement('div'); error.className = 'login-error'; form.querySelector('h1').after(error); }
  error.textContent = message;
}
function renderCounter() {
  const categories = ['All items', ...new Set(state.menu.map(item => item.category))];
  const menu = state.menu.filter(item => item.active !== false && (state.category === 'All items' || item.category === state.category));
  const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const taxRate = Number(state.settings.taxRate) || 0;
  const taxAmount = Math.round(subtotal * taxRate / 100);
  return `${heading('FRONT OF HOUSE', 'Order counter', 'Build an order and send it straight to the kitchen.', '<span class="date-pill">● &nbsp; Connected to kitchen</span>')}
    <div class="counter-layout"><div><div class="category-row">${categories.map(category => `<button class="category-chip ${category === state.category ? 'active' : ''}" data-category="${safe(category)}">${safe(category)}</button>`).join('')}</div><div class="menu-grid">${menu.map(item => `<article class="menu-card" data-add="${item.id}"><div class="dish-art ${item.color}"><span>${foodEmoji[item.name] || '🍽️'}</span></div><div class="dish-copy"><strong>${safe(item.name)}</strong><small>${safe(item.category)}</small><div class="dish-bottom"><span class="dish-price">${money(item.price)}</span><button class="add-dish" aria-label="Add ${safe(item.name)}">+</button></div></div></article>`).join('')}</div></div>
    <aside class="panel cart-panel"><div class="cart-head"><strong>Current order</strong><small>${state.cart.reduce((sum, item) => sum + item.qty, 0)} items</small></div><div class="cart-table-select"><label>TABLE OR ORDER TYPE</label><select id="table-select"><option value="04" ${state.table === '04' ? 'selected' : ''}>Table 04 · 2 guests</option><option value="08" ${state.table === '08' ? 'selected' : ''}>Table 08 · 4 guests</option><option value="12" ${state.table === '12' ? 'selected' : ''}>Table 12 · 2 guests</option><option value="Takeaway" ${state.table === 'Takeaway' ? 'selected' : ''}>Takeaway</option></select></div><div class="cart-items">${state.cart.length ? state.cart.map(item => `<div class="cart-line"><div class="cart-line-copy"><strong>${safe(item.name)}</strong><small>${money(item.price)} each</small></div><div class="qty-control"><button data-qty="${item.id}" data-delta="-1">−</button><b>${item.qty}</b><button data-qty="${item.id}" data-delta="1">+</button></div></div>`).join('') : '<div class="empty-cart">Tap a dish to add it here</div>'}</div><div class="note-field"><label>NOTE FOR THE KITCHEN</label><input id="order-note" placeholder="e.g. Mild spice, no onions" /></div><div class="cart-totals"><div class="total-row"><span>Subtotal</span><b>${money(subtotal)}</b></div><div class="total-row"><span>Tax estimate · ${taxRate}%</span><b>${money(taxAmount)}</b></div><div class="total-row grand"><span>Order total</span><b>${money(subtotal + taxAmount)}</b></div></div><button class="primary-button send-order" id="send-order" ${state.cart.length ? '' : 'disabled'}>Send to kitchen &nbsp; →</button></aside></div>`;
}
function renderKitchen() {
  const orders = state.orders.filter(order => ['new', 'preparing'].includes(order.status));
  return `${heading('BACK OF HOUSE', 'Kitchen display', 'A live queue for the team. Updates sync across every connected screen.', '<div class="screen-tabs"><button class="active">All stations</button><button>Hot kitchen</button><button>Bar</button></div>')}
  <div class="kitchen-stats"><div class="kitchen-stat"><strong>${orders.filter(o => o.status === 'new').length}</strong> New tickets</div><div class="kitchen-stat"><strong>${orders.filter(o => o.status === 'preparing').length}</strong> In preparation</div><div class="kitchen-stat"><strong>${state.orders.filter(o => o.status === 'ready').length}</strong> Ready to serve</div></div>
  <div class="kitchen-grid">${orders.length ? orders.map(order => kitchenTicket(order)).join('') : '<div class="no-orders">✨<br><br>All caught up. New orders will appear here automatically.</div>'}</div>`;
}
function kitchenTicket(order) {
  const next = order.status === 'new' ? 'preparing' : 'ready';
  const action = order.status === 'new' ? 'Start preparing' : 'Mark ready';
  const age = Math.floor((Date.now() - order.createdAt) / 60000);
  return `<article class="ticket"><div class="ticket-top"><div><strong>${safe(order.number)} · ${safe(order.label)}</strong><small>${new Date(order.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} &nbsp;·&nbsp; ${order.items.reduce((sum, item) => sum + item.qty, 0)} items</small></div><span class="status ${order.status}">${labels[order.status]}</span></div><div class="ticket-body">${order.items.map(item => `<div class="ticket-item"><span class="item-qty">${item.qty}×</span><span>${safe(item.name)}${item.note ? `<small class="item-note">${safe(item.note)}</small>` : ''}</span></div>`).join('')}${order.note ? `<div class="item-note">Note: ${safe(order.note)}</div>` : ''}</div><div class="ticket-footer"><span class="ticket-age ${age >= 15 ? 'late' : ''}">◷ &nbsp; ${age < 1 ? 'Just now' : `${age} min ago`}</span><button class="ticket-action ${next === 'ready' ? 'ready-action' : ''}" data-status="${order.id}" data-next="${next}">${action} &nbsp; →</button></div></article>`;
}
function renderBilling() {
  const orders = state.orders.filter(order => state.filter === 'All orders' || (state.filter === 'Open bills' ? !order.paid : order.paid));
  const paid = state.orders.filter(order => order.paid);
  const open = state.orders.filter(order => !order.paid);
  return `${heading('CASHIER', 'Billing & orders', 'Review live bills and take payment at the counter.', '<span class="date-pill">▣ &nbsp; Today</span><button class="primary-button" data-go="counter">＋ &nbsp; New order</button>')}
  <div class="billing-layout"><section class="panel"><div class="panel-head"><div><div class="panel-title">Order book</div><div class="panel-subtitle">${state.orders.length} orders · Shared restaurant workspace</div></div></div><div class="filter-row">${['All orders', 'Open bills', 'Paid'].map(filter => `<button class="filter-pill ${state.filter === filter ? 'active' : ''}" data-filter="${filter}">${filter}</button>`).join('')}</div><div class="bill-row header"><span>ORDER</span><span>TYPE / TABLE</span><span>TIME</span><span>AMOUNT</span><span>STATUS</span></div>${orders.length ? orders.map(order => `<div class="bill-row"><span class="strong">${safe(order.number)}</span><span>${safe(order.label)}</span><span>${new Date(order.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span><span class="amount">${money(total(order))}</span><span>${order.paid ? '<span class="status paid">Paid</span>' : `<div class="bill-actions"><button data-go="kitchen">Kitchen</button><button class="pay" data-pay="${order.id}">Take payment</button></div>`}</span></div>`).join('') : '<div class="empty-hint">No orders match this filter.</div>'}</section>
  <aside class="panel bill-summary"><h3>Today at a glance</h3><div class="summary-line"><span>Gross sales</span><strong>${money(moneySummary(state.orders))}</strong></div><div class="summary-line"><span>Payments collected</span><strong>${money(moneySummary(paid))}</strong></div><div class="summary-line"><span>Open balance</span><strong>${money(moneySummary(open))}</strong></div><div class="summary-line"><span>Paid bills</span><strong>${paid.length}</strong></div><div class="summary-insight"><b>● Live sync is on</b><br>Kitchen status and payment changes sync across connected screens.</div></aside></div>`;
}
function elapsed(timestamp) { const min = Math.floor((Date.now() - timestamp) / 60000); return min < 1 ? 'just now' : `${min} min ago`; }

const recordFields = {
  menu: [['name', 'Dish name', 'text'], ['category', 'Category', 'select', ['Starters', 'Mains', 'Breads', 'Drinks', 'Desserts']], ['price', 'Price (₹)', 'number']],
  inventory: [['name', 'Ingredient', 'text'], ['category', 'Category', 'text'], ['unit', 'Unit', 'text'], ['quantity', 'Opening quantity', 'number'], ['minimum', 'Low stock level', 'number'], ['unitCost', 'Cost per unit (₹)', 'number']],
  suppliers: [['name', 'Supplier name', 'text'], ['category', 'Products supplied', 'text'], ['contact', 'Phone or email', 'text']],
  customers: [['name', 'Guest name', 'text'], ['phone', 'Phone', 'tel'], ['email', 'Email', 'email'], ['notes', 'Preferences or notes', 'text']],
  staff: [['name', 'Team member name', 'text'], ['role', 'Service role', 'text']],
  'purchase-orders': [['supplier', 'Supplier', 'select-suppliers'], ['status', 'Status', 'select', ['Pending delivery', 'Received']]],
  reservations: [['guest', 'Guest name', 'text'], ['phone', 'Phone', 'tel'], ['date', 'Arrival time', 'datetime-local'], ['partySize', 'Guests', 'number']]
};
function openRecordDialog(collection, recordId = '') {
  const fields = recordFields[collection]; if (!fields) return;
  const key = collection === 'purchase-orders' ? 'purchaseOrders' : collection;
  const existing = recordId ? state[key].find(record => record.id === recordId) : null;
  const action = existing ? 'Edit' : 'Add';
  const title = existing ? `${action} ${({ menu: 'menu item', inventory: 'ingredient', suppliers: 'supplier', customers: 'customer', staff: 'team member', 'purchase-orders': 'purchase order', reservations: 'reservation' })[collection]}` : ({ menu: 'Add menu item', inventory: 'Add ingredient', suppliers: 'Add supplier', customers: 'Add customer', staff: 'Add team member', 'purchase-orders': 'Create purchase order', reservations: 'Add reservation' })[collection];
  const body = fields.map(([key, label, type, options]) => {
    let input;
    if (type === 'select') input = `<select name="${key}" required>${options.map(value => `<option ${existing?.[key] === value ? 'selected' : ''}>${safe(value)}</option>`).join('')}</select>`;
    else if (type === 'select-suppliers') input = `<select name="${key}" required>${state.suppliers.map(supplier => `<option ${existing?.[key] === supplier.name ? 'selected' : ''}>${safe(supplier.name)}</option>`).join('')}</select>`;
    else {
      let value = existing?.[key] ?? '';
      if (type === 'datetime-local' && value) { const date = new Date(value); value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`; }
      input = `<input name="${key}" type="${type}" value="${safe(value)}" ${type === 'number' ? 'min="0" step="any"' : ''} required />`;
    }
    return `<label>${safe(label)}${input}</label>`;
  }).join('');
  const overlay = document.createElement('div'); overlay.className = 'dialog-overlay';
  overlay.innerHTML = `<form class="record-dialog"><button class="dialog-close" type="button" aria-label="Close">×</button><div class="eyebrow">KAVORA WORKSPACE</div><h2>${title}</h2><p>Save this record to the shared restaurant workspace.</p><div class="dialog-fields">${body}</div><div class="dialog-actions"><button type="button" class="subtle-button dialog-cancel">Cancel</button><button class="primary-button">Save record</button></div></form>`;
  document.body.append(overlay);
  overlay.querySelector('.dialog-close').addEventListener('click', () => overlay.remove());
  overlay.querySelector('.dialog-cancel').addEventListener('click', () => overlay.remove());
  overlay.querySelector('form').addEventListener('submit', async event => {
    event.preventDefault(); const values = Object.fromEntries(new FormData(event.currentTarget));
    for (const key of ['price', 'quantity', 'minimum', 'unitCost', 'taxRate']) if (values[key] !== undefined) values[key] = Number(values[key]);
    if (collection === 'staff' && !existing) values.active = true;
    if (collection === 'purchase-orders' && !existing) { values.date = Date.now(); values.items = []; values.total = 0; }
    if (collection === 'reservations') { values.partySize = Number(values.partySize); if (!existing) values.status = 'Confirmed'; values.date = new Date(values.date).getTime(); }
    try { await api(`/api/${collection}${existing ? `/${recordId}` : ''}`, { method: existing ? 'PATCH' : 'POST', body: JSON.stringify(values) }); overlay.remove(); flash(`${title.replace('Add ', '').replace('Create ', '').replace('Edit ', '')} saved`); }
    catch (error) { flash(error.message); }
  });
}
function openPaymentDialog(orderId) {
  const order = state.orders.find(item => item.id === orderId); if (!order) return;
  const overlay = document.createElement('div'); overlay.className = 'dialog-overlay';
  overlay.innerHTML = `<form class="record-dialog payment-dialog"><button class="dialog-close" type="button" aria-label="Close">×</button><div class="eyebrow">CASHIER</div><h2>Take payment</h2><p>${safe(order.number)} · ${safe(order.label)}</p><div class="payment-due"><span>Amount due</span><strong>${money(total(order))}</strong></div><label class="payment-method-label">PAYMENT METHOD<select name="method"><option>Cash</option><option>UPI</option><option>Card</option></select></label><div class="dialog-actions"><button type="button" class="subtle-button dialog-cancel">Cancel</button><button class="primary-button">Record payment</button></div></form>`;
  document.body.append(overlay); overlay.querySelector('.dialog-close').addEventListener('click', () => overlay.remove()); overlay.querySelector('.dialog-cancel').addEventListener('click', () => overlay.remove());
  overlay.querySelector('form').addEventListener('submit', async event => {
    event.preventDefault(); const method = new FormData(event.currentTarget).get('method');
    try { await api(`/api/orders/${order.id}`, { method: 'PATCH', body: JSON.stringify({ paid: true, paymentMethod: method, status: 'served' }) }); overlay.remove(); flash(`Payment recorded · ${method}`); }
    catch (error) { flash(error.message); }
  });
}

function bindViewActions() {
  document.querySelectorAll('[data-go]').forEach(button => button.addEventListener('click', () => setView(button.dataset.go)));
  document.querySelectorAll('[data-category]').forEach(button => button.addEventListener('click', () => { state.category = button.dataset.category; render(); }));
  document.querySelectorAll('[data-add]').forEach(button => button.addEventListener('click', () => {
    const item = state.menu.find(entry => entry.id === button.dataset.add); const existing = state.cart.find(entry => entry.id === item.id);
    if (existing) existing.qty += 1; else state.cart.push({ ...item, qty: 1 }); render();
  }));
  document.querySelectorAll('[data-qty]').forEach(button => button.addEventListener('click', () => {
    const line = state.cart.find(item => item.id === button.dataset.qty); line.qty += Number(button.dataset.delta);
    if (!line.qty) state.cart = state.cart.filter(item => item.id !== line.id); render();
  }));
  const tableSelect = document.querySelector('#table-select'); if (tableSelect) tableSelect.addEventListener('change', event => { state.table = event.target.value; });
  const sendButton = document.querySelector('#send-order'); if (sendButton) sendButton.addEventListener('click', async () => {
    sendButton.disabled = true; sendButton.textContent = 'Sending to kitchen…';
    try {
      if (!state.pendingOrderKey) state.pendingOrderKey = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
      const note = document.querySelector('#order-note').value;
      await api('/api/orders', { method: 'POST', body: JSON.stringify({ idempotencyKey: state.pendingOrderKey, table: state.table === 'Takeaway' ? '' : state.table, note, items: state.cart.map(({ id, name, category, price, qty }) => ({ id, name, category, price, qty })) }) });
      state.cart = []; state.pendingOrderKey = ''; setView('kitchen'); flash('Order sent to the kitchen');
    } catch (error) { flash(error.message); }
    finally { const current = document.querySelector('#send-order'); if (current) { current.disabled = state.cart.length === 0; current.textContent = 'Send to kitchen  →'; } }
  });
  document.querySelectorAll('[data-status]').forEach(button => button.addEventListener('click', async () => {
    try { await api(`/api/orders/${button.dataset.status}`, { method: 'PATCH', body: JSON.stringify({ status: button.dataset.next }) }); flash(button.dataset.next === 'ready' ? 'Order marked ready' : 'Preparation started'); }
    catch (error) { flash(error.message); }
  }));
  document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => { state.filter = button.dataset.filter; render(); }));
  document.querySelectorAll('[data-new]').forEach(button => button.addEventListener('click', () => openRecordDialog(button.dataset.new)));
  document.querySelectorAll('[data-edit]').forEach(button => button.addEventListener('click', () => { const [collection, id] = button.dataset.edit.split(':'); openRecordDialog(collection, id); }));
  document.querySelectorAll('[data-menu-active]').forEach(button => button.addEventListener('click', async () => {
    const item = state.menu.find(entry => entry.id === button.dataset.menuActive);
    try { await api(`/api/menu/${item.id}`, { method: 'PATCH', body: JSON.stringify({ active: item.active === false }) }); flash(item.active === false ? 'Item is available for ordering' : 'Item is unavailable for ordering'); } catch (error) { flash(error.message); }
  }));
  document.querySelectorAll('[data-table]').forEach(button => button.addEventListener('click', () => { state.table = button.dataset.table; setView('counter'); }));
  document.querySelectorAll('[data-delete]').forEach(button => button.addEventListener('click', async () => {
    const [collection, id] = button.dataset.delete.split(':');
    if (!confirm('Delete this record from the shared workspace?')) return;
    try { await api(`/api/${collection}/${id}`, { method: 'DELETE' }); flash('Record deleted'); } catch (error) { flash(error.message); }
  }));
  document.querySelectorAll('[data-staff-toggle]').forEach(button => button.addEventListener('click', async () => {
    const person = state.staff.find(item => item.id === button.dataset.staffToggle);
    try { await api(`/api/staff/${person.id}`, { method: 'PATCH', body: JSON.stringify({ active: !person.active }) }); } catch (error) { flash(error.message); }
  }));
  document.querySelectorAll('[data-reservation]').forEach(button => button.addEventListener('click', async () => {
    const reservation = state.reservations.find(item => item.id === button.dataset.reservation);
    try { await api(`/api/reservations/${reservation.id}`, { method: 'PATCH', body: JSON.stringify({ status: button.dataset.next }) }); flash(`Reservation ${button.dataset.next.toLowerCase()}`); } catch (error) { flash(error.message); }
  }));
  const exportButton = document.querySelector('[data-export]');
  if (exportButton) exportButton.addEventListener('click', () => {
    const rows = [['Order', 'Table or type', 'Created', 'Status', 'Subtotal', 'Tax', 'Total', 'Payment method'], ...state.orders.map(order => [order.number, order.label, new Date(order.createdAt).toISOString(), order.paid ? 'Paid' : labels[order.status], order.subtotal ?? subtotal(order), order.taxAmount ?? 0, total(order), order.payment?.method || ''])];
    const csv = rows.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\n');
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); link.download = `kavora-orders-${new Date().toISOString().slice(0, 10)}.csv`; link.click(); URL.revokeObjectURL(link.href); flash('Orders CSV exported');
  });
  const stockCountButton = document.querySelector('[data-stock-count]');
  if (stockCountButton) stockCountButton.addEventListener('click', async () => {
    const item = state.inventory[0]; if (!item) return flash('Add an ingredient first');
    const count = prompt(`Count current ${item.name} stock (${item.unit}):`, item.quantity);
    if (count === null || !Number.isFinite(Number(count)) || Number(count) < 0) return;
    try { await api(`/api/inventory/${item.id}`, { method: 'PATCH', body: JSON.stringify({ quantity: Number(count) }) }); flash('Stock count saved'); } catch (error) { flash(error.message); }
  });
  const settingsButton = document.querySelector('[data-save-settings]');
  if (settingsButton) settingsButton.addEventListener('click', async () => {
    const values = Object.fromEntries([...document.querySelectorAll('[data-setting]')].map(input => [input.dataset.setting, input.value]));
    try { await api('/api/settings', { method: 'PATCH', body: JSON.stringify(values) }); flash('Restaurant profile saved'); } catch (error) { flash(error.message); }
  });
  document.querySelectorAll('[data-pay]').forEach(button => button.addEventListener('click', async () => {
    openPaymentDialog(button.dataset.pay);
  }));
}

async function init() {
  document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => setView(button.dataset.view)));
  document.querySelector('#copy-link').addEventListener('click', async () => {
    const link = `${shareOrigin()}/?screen=kitchen`;
    try { await navigator.clipboard.writeText(link); flash('Kitchen screen link copied'); } catch { flash(link); }
  });
  document.querySelector('#logout').addEventListener('click', async () => {
    try { await api('/api/logout', { method: 'POST', body: '{}' }); renderLogin(); } catch (error) { flash(error.message); }
  });
  try {
    await api('/api/session');
  } catch {
    try {
      const setup = await api('/api/setup');
      renderLogin('', setup);
    } catch { renderLogin(); }
    return;
  }
  document.querySelector('.app-shell').classList.remove('auth-locked');
  try {
    const data = await api('/api/state'); Object.assign(state, data);
    state.network = await api('/api/network');
    document.querySelector('#network-copy').textContent = `Shared workspace · ${shareOrigin()}`;
    render();
    const params = new URLSearchParams(location.search); if (params.get('screen') === 'kitchen') setView('kitchen'); if (params.get('screen') === 'billing') setView('billing');
    const source = new EventSource('/api/events');
    source.addEventListener('state', event => { Object.assign(state, JSON.parse(event.data)); render(); });
    source.onerror = () => { document.querySelector('#network-copy').textContent = 'Reconnecting to the local service…'; };
  } catch (error) { document.querySelector('#view').innerHTML = `<div class="panel no-orders">Could not connect to the local Kavora service.<br><br>${safe(error.message)}</div>`; }
}
setInterval(() => { document.querySelector('#clock').textContent = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }); }, 1000);
init();
