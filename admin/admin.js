import { SUPABASE_URL, SUPABASE_KEY } from '/shop/config.js';
import { rupees } from '/shop/pricing.js';

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = (s, el = document) => el.querySelector(s);
const app = $('#app');
const dialog = $('#dialog');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const when = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const img = (src) => (src ? `<img src="${esc(src)}" alt="" loading="lazy" />` : '<span class="thumb"></span>');
const wa = (phone, text, code = '91') => `https://wa.me/${code}${encodeURIComponent(phone)}?text=${encodeURIComponent(text)}`;

const ORDER_STATUS = {
  pending: 'Not paid', paid: 'Paid, to pack', packed: 'Packed', shipped: 'Shipped', delivered: 'Delivered', exchange: 'Exchange', cancelled: 'Cancelled',
};
const INQUIRY_STATUS = { new: 'New', replied: 'Replied', closed: 'Closed' };
const PAGES = { home: 'Home', orders: 'Orders', products: 'Products', inquiries: 'Inquiries', customers: 'Customers', offers: 'Offers', settings: 'Settings' };

const data = { orders: [], products: [], inquiries: [], customers: [], offers: [], settings: null, mode: null };
const view = { page: PAGES[location.hash.slice(1)] ? location.hash.slice(1) : 'home', orders: 'paid', inquiries: 'new', search: '' };
let signedIn = false;

let toastTimer;
function toast(message) {
  const t = $('#toast');
  // An open dialog sits above everything else, so the message has to live inside it.
  (dialog.open ? dialog : document.body).append(t);
  t.textContent = message;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3500);
}
/** Runs a database request and turns any problem into a readable message. */
async function run(query) {
  const { data: rows, error } = await query;
  if (error) {
    console.error(error);
    throw new Error(error.message || 'That did not work. Please try again.');
  }
  return rows;
}

/* ---------- Loading ---------- */
async function load() {
  const [orders, products, inquiries, customers, offers, settings, status] = await Promise.all([
    run(sb.from('orders').select('*').order('created_at', { ascending: false }).limit(1000)),
    run(sb.from('products').select('*').order('sort').order('created_at')),
    run(sb.from('inquiries').select('*').order('created_at', { ascending: false }).limit(1000)),
    run(sb.from('customers').select('*').order('created_at', { ascending: false }).limit(1000)),
    run(sb.from('offers').select('*').order('created_at')),
    run(sb.from('settings').select('*').single()),
    fetch('/api/status').then((r) => r.json()).catch(() => ({})),
  ]);
  Object.assign(data, { orders, products, inquiries, customers, offers, settings, mode: status.mode });
}
async function refresh() {
  await load();
  render();
}

/* ---------- Sign in ---------- */
function renderLogin(message = '') {
  signedIn = false;
  app.innerHTML = `
    <form class="login" data-form="login">
      <img src="/assets/emblem.webp" alt="" width="588" height="624" />
      <h1>Store admin</h1>
      <label>Email<input name="email" type="email" required autocomplete="username" /></label>
      <label>Password<input name="password" type="password" required autocomplete="current-password" /></label>
      <button class="btn">Sign in</button>
      <p class="error" role="alert">${esc(message)}</p>
      <p class="small"><a href="/">Back to the shop</a></p>
    </form>`;
}
async function enter() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return renderLogin();
  try {
    if (!(await run(sb.rpc('am_i_admin')))) {
      await sb.auth.signOut();
      return renderLogin('This account is not allowed to manage the store.');
    }
    await load();
  } catch {
    app.innerHTML = '<div class="login"><h1>Could not connect</h1><p>Please check your internet connection.</p><button class="btn" data-act="retry">Try again</button></div>';
    return;
  }
  signedIn = true;
  render();
}

/* ---------- Pages ---------- */
const toPack = () => data.orders.filter((o) => o.status === 'paid');
const newInquiries = () => data.inquiries.filter((i) => i.status === 'new');
const orderRow = (o) => `
  <li><button class="item order" data-act="order" data-id="${o.id}">
    <span><strong>${esc(o.order_number)}</strong> ${o.is_test ? '<span class="tag test">Test</span>' : ''}<br /><span class="muted small">${when(o.created_at)}</span></span>
    <span>${esc(o.name)}, ${esc(o.city)}<br /><span class="muted small">${o.items.reduce((n, i) => n + i.qty, 0)} pcs: ${esc(o.items.map((i) => i.name).join(', '))}</span></span>
    <span class="num">${rupees(o.total)}</span>
    <span><span class="tag ${o.status}">${ORDER_STATUS[o.status]}</span></span>
  </button></li>`;
const list = (rows, empty) => (rows.length ? `<ul class="list">${rows.join('')}</ul>` : `<div class="list empty">${empty}</div>`);
const tabs = (key, options) => `<div class="tabs" role="group">${options.map(([id, label, n]) =>
  `<button data-act="tab" data-key="${key}" data-id="${id}" aria-pressed="${view[key] === id}">${label}${n === undefined ? '' : ` (${n})`}</button>`).join('')}</div>`;

const pages = {
  home() {
    const month = new Date();
    month.setDate(1);
    month.setHours(0, 0, 0, 0);
    const sold = data.orders.filter((o) => !o.is_test && o.paid_at && o.status !== 'cancelled' && new Date(o.paid_at) >= month);
    const low = data.products.flatMap((p) => p.sizes.filter((s) => s.stock !== null && s.stock <= 3).map((s) => ({ p, s })));
    return `
      <div class="head"><h1>Home</h1><button class="btn" data-act="product">Add product</button></div>
      <div class="stats">
        <button class="stat" data-act="go" data-id="orders"><b>${toPack().length}</b>Orders to pack</button>
        <button class="stat" data-act="go" data-id="inquiries"><b>${newInquiries().length}</b>New inquiries</button>
        <div class="stat"><b>${rupees(sold.reduce((n, o) => n + o.total, 0))}</b>Sales this month</div>
        <div class="stat"><b>${sold.length}</b>Orders this month</div>
      </div>
      <div class="two">
        <div><div class="panel"><h2>Latest orders</h2>${data.orders.length ? `<ul class="plain">${data.orders.slice(0, 6).map(orderRow).join('')}</ul>` : '<p class="muted">Orders will appear here.</p>'}</div></div>
        <div class="panel"><h2>Low stock</h2>${low.length
          ? `<ul class="plain">${low.map(({ p, s }) => `<li><button class="item order" data-act="product" data-id="${p.id}"><span>${esc(p.name)}, ${esc(s.size)}</span><strong>${s.stock || 'Sold out'}</strong></button></li>`).join('')}</ul>`
          : '<p class="muted">Nothing is running low. Only sizes with a stock count are watched.</p>'}</div>
      </div>`;
  },

  orders() {
    const n = (s) => data.orders.filter((o) => o.status === s).length;
    const term = view.search.toLowerCase();
    const rows = data.orders.filter((o) => (term
      ? [o.order_number, o.name, o.phone, o.city].some((v) => v.toLowerCase().includes(term))
      : view.orders === 'all' || o.status === view.orders));
    return `
      <div class="head"><h1>Orders</h1><div class="row">
        ${data.orders.some((o) => o.is_test) ? '<button class="btn line" data-act="clear-tests">Delete test orders</button>' : ''}
        <button class="btn line" data-act="export">Download as spreadsheet</button></div></div>
      ${tabs('orders', [['paid', 'To pack', n('paid')], ['packed', 'Packed', n('packed')], ['shipped', 'Shipped', n('shipped')], ['delivered', 'Delivered'], ['exchange', 'Exchange', n('exchange')], ['pending', 'Not paid'], ['cancelled', 'Cancelled'], ['all', 'All']])}
      <p><input class="search" type="search" id="search" placeholder="Search order, name, phone or city" aria-label="Search orders" value="${esc(view.search)}" /></p><br />
      ${list(rows.map(orderRow), term ? 'No order matches that search.' : 'No orders here.')}`;
  },

  products() {
    return `
      <div class="head"><h1>Products</h1><button class="btn" data-act="product">Add product</button></div>
      ${list(data.products.map((p) => `
        <li><button class="item product" data-act="product" data-id="${p.id}">
          ${img(p.images[0])}
          <span><strong>${esc(p.name)}</strong></span>
          <span class="cat muted">${esc(p.category)}</span>
          <span class="stock small muted">${p.sizes.map((s) => `${esc(s.size)}${s.stock === null ? '' : `: ${s.stock || 'sold out'}`}`).join(', ')}</span>
          <span class="num">${rupees(p.price)}${p.active ? '' : '<br /><span class="tag">Hidden</span>'}</span>
        </button></li>`), 'No products yet. Add your first one.')}`;
  },

  inquiries() {
    const rows = data.inquiries.filter((i) => view.inquiries === 'all' || i.status === view.inquiries);
    return `
      <div class="head"><h1>Inquiries</h1></div>
      ${tabs('inquiries', [['new', 'New', newInquiries().length], ['replied', 'Replied'], ['closed', 'Closed'], ['all', 'All']])}
      ${list(rows.map((i) => `
        <li><button class="item order" data-act="inquiry" data-id="${i.id}">
          <span><strong>${esc(i.name)}</strong><br /><span class="muted small">${when(i.created_at)}</span></span>
          <span>${i.product_name ? `<span class="small muted">${esc(i.product_name)}</span><br />` : ''}${esc(i.message.slice(0, 110))}${i.message.length > 110 ? '…' : ''}</span>
          <span></span><span><span class="tag ${i.status}">${INQUIRY_STATUS[i.status]}</span></span>
        </button></li>`), 'No inquiries here.')}`;
  },

  customers() {
    const term = view.search.toLowerCase();
    const rows = data.customers.filter((c) => [c.name, c.phone, c.city].some((v) => v.toLowerCase().includes(term)));
    return `
      <div class="head"><div><h1>Customers</h1><p class="muted">People who created an account on the website. Guests are not listed.</p></div></div>
      <p><input class="search" type="search" id="search" placeholder="Search name, phone or city" aria-label="Search customers" value="${esc(view.search)}" /></p><br />
      ${list(rows.map((c) => `
        <li><button class="item order" data-act="customer" data-id="${c.id}">
          <span><strong>${esc(c.name)}</strong><br /><span class="muted small">Joined ${when(c.created_at)}</span></span>
          <span>+${esc(c.country_code)} ${esc(c.phone)}</span>
          <span class="muted">${esc(c.city)}</span>
          <span class="muted">Orders: ${data.orders.filter((o) => o.customer_id === c.id && o.paid_at).length}</span>
        </button></li>`), term ? 'No customer matches that search.' : 'No customers have signed up yet.')}`;
  },

  offers() {
    const name = (id) => esc(data.products.find((p) => p.id === id)?.name);
    return `
      <div class="head"><div><h1>Offers</h1><p class="muted">Two pieces for one lower price. The bag applies it by itself.</p></div><button class="btn" data-act="offer">Add offer</button></div>
      ${list(data.offers.map((o) => `
        <li><button class="item offer" data-act="offer" data-id="${o.id}">
          <strong>${esc(o.name)}</strong><span class="muted">${name(o.product_a)} + ${name(o.product_b)}</span>
          <span class="num">${rupees(o.price)}</span><span><span class="tag ${o.active ? 'on' : ''}">${o.active ? 'On' : 'Off'}</span></span>
        </button></li>`), 'No offers. Every piece sells at its own price.')}`;
  },

  settings() {
    const s = data.settings;
    const pay = {
      demo: 'Dummy payments. Customers see a test screen and no money is taken.',
      test: 'Razorpay test mode. No real money is taken.',
      live: 'Razorpay is live and taking real payments.',
    }[data.mode] ?? 'Could not check. Refresh to try again.';
    return `
      <div class="head"><h1>Settings</h1></div>
      <form class="panel" data-form="settings"><div class="form">
        <label class="wide">Message at the top of the website<input name="announcement" maxlength="140" value="${esc(s.announcement)}" /><small>Leave empty to hide the bar.</small></label>
        <label>WhatsApp number for orders<input name="whatsapp" inputmode="tel" value="${esc(s.whatsapp)}" placeholder="10-digit mobile number" /><small>Customers will see this number.</small></label>
        <label>Phone shown on the website<input name="phone" inputmode="tel" maxlength="20" value="${esc(s.phone)}" /></label>
        <label>Email shown on the website<input name="email" type="email" value="${esc(s.email)}" /></label>
        <label>Categories<input name="categories" required value="${esc(s.categories.join(', '))}" /><small>Separate with commas, in the order you want them.</small></label>
        <label class="check wide"><input name="checkout_open" type="checkbox" ${s.checkout_open ? 'checked' : ''} />Take orders on the website</label>
        <p class="error wide" role="alert"></p>
        <div class="wide"><button class="btn">Save settings</button></div>
      </div></form>
      <div class="panel"><h2>Home page banner</h2>${bannerPreview(s)}<br /><button class="btn line" data-act="banner">Change banner</button></div>
      <div class="panel"><h2>Payments</h2><p>${pay}</p></div>
      <form class="panel" data-form="password"><h2>Change password</h2><div class="form">
        <label>New password<input name="password" type="password" minlength="10" required autocomplete="new-password" /><small>At least 10 characters.</small></label>
        <p class="error wide" role="alert"></p>
        <div class="wide"><button class="btn line">Change password</button></div>
      </div></form>
      <button class="btn line" data-act="signout">Sign out</button>`;
  },
};

function render() {
  if (!signedIn) return;
  const counts = { orders: toPack().length, inquiries: newInquiries().length };
  const focused = document.activeElement?.id === 'search';
  app.innerHTML = `
    <div class="shell">
      <nav class="side" aria-label="Admin">
        <div class="brand"><img src="/assets/emblem.webp" alt="" width="588" height="624" />Poise &amp; Plush</div>
        ${Object.entries(PAGES).map(([id, label]) => `<button data-act="go" data-id="${id}" ${view.page === id ? 'aria-current="page"' : ''}>${label}${counts[id] ? `<span class="count">${counts[id]}</span>` : ''}</button>`).join('')}
        <a class="end" href="/" target="_blank" rel="noopener">View website</a>
      </nav>
      <main class="main">
        ${data.mode && data.mode !== 'live' ? '<p class="banner">Payments are in test mode. Orders marked Test are not real, so do not ship them.</p>' : ''}
        ${pages[view.page]()}
      </main>
    </div>`;
  if (focused && $('#search')) {
    $('#search').focus();
    $('#search').setSelectionRange(view.search.length, view.search.length);
  }
}

/* ---------- Dialogs ---------- */
function openDialog(html) {
  dialog.innerHTML = html;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
const dialogHead = (title) => `<div class="row between"><h2>${title}</h2><button type="button" class="close" data-act="close" aria-label="Close">✕</button></div>`;
const options = (map, value) => Object.entries(map).map(([k, v]) => `<option value="${esc(k)}" ${k === value ? 'selected' : ''}>${esc(v)}</option>`).join('');

function openOrder(o) {
  const address = `${o.name}\n${o.address}\n${o.city}, ${o.state} ${o.pincode}\nPhone: +${o.country_code} ${o.phone}`;
  openDialog(`<form class="dlg" data-form="order" data-id="${o.id}">
    ${dialogHead(`Order ${esc(o.order_number)}`)}
    ${o.is_test ? '<p class="banner">Test order. No money was taken, so do not ship it.</p>' : ''}
    <ul class="lines">${o.items.map((i) => `<li>${img(i.image)}<span><strong>${esc(i.name)}</strong><br />Size ${esc(i.size)}, quantity ${i.qty}</span><span class="num">${rupees(i.price * i.qty)}</span></li>`).join('')}</ul>
    <div class="totals num">
      ${o.offer_saving ? `<div><span>Subtotal</span><span>${rupees(o.subtotal)}</span></div><div><span>Offer</span><span>−${rupees(o.offer_saving)}</span></div>` : ''}
      <div class="grand"><span>${o.paid_at ? 'Paid' : 'Total, not paid'}</span><span>${rupees(o.total)}</span></div>
      ${o.payment_id ? `<p class="small muted">${esc(o.payment_method)}, ${esc(o.payment_id)}, ${when(o.paid_at)}</p>` : ''}
    </div>
    <div><h3>Deliver to</h3><p class="pre">${esc(address)}</p></div>
    <div class="row">
      <button type="button" class="btn line" data-act="copy" data-text="${esc(address)}">Copy address</button>
      <a class="btn line" href="tel:+${esc(o.country_code)}${esc(o.phone)}">Call</a>
      <a class="btn line" target="_blank" rel="noopener" href="${esc(wa(o.phone, `Hi ${o.name}, this is Poise & Plush about your order ${o.order_number}.`, o.country_code))}">WhatsApp</a>
      ${o.email ? `<a class="btn line" href="mailto:${esc(o.email)}">Email</a>` : ''}
    </div>
    <div class="form">
      <label>Status<select name="status">${options(o.paid_at ? Object.fromEntries(Object.entries(ORDER_STATUS).filter(([k]) => k !== 'pending')) : { pending: ORDER_STATUS.pending, cancelled: ORDER_STATUS.cancelled }, o.status)}</select></label>
      <label>Courier and tracking number<input name="tracking" maxlength="120" value="${esc(o.tracking)}" /></label>
      <p class="wide muted">The customer sees the status and tracking number in their account as soon as you save.</p>
      <label class="wide">Private note<textarea name="note" rows="2" maxlength="1000">${esc(o.note)}</textarea></label>
    </div>
    <p class="error" role="alert"></p>
    <div class="dlg-foot"><button class="btn">Save order</button></div>
  </form>`);
}

function openInquiry(i) {
  openDialog(`<form class="dlg" data-form="inquiry" data-id="${i.id}">
    ${dialogHead(esc(i.name))}
    <p class="muted">${when(i.created_at)}${i.product_name ? `, about ${esc(i.product_name)}` : ''}</p>
    <p class="pre">${esc(i.message)}</p>
    <div class="row">
      <a class="btn" target="_blank" rel="noopener" href="${esc(wa(i.phone, `Hi ${i.name}, this is Poise & Plush. Thank you for your question${i.product_name ? ` about the ${i.product_name}` : ''}.`))}">Reply on WhatsApp</a>
      <a class="btn line" href="tel:+91${esc(i.phone)}">Call ${esc(i.phone)}</a>
      ${i.email ? `<a class="btn line" href="mailto:${esc(i.email)}">Email</a>` : ''}
    </div>
    <div class="form">
      <label>Status<select name="status">${options(INQUIRY_STATUS, i.status)}</select></label>
      <label class="wide">Private note<textarea name="note" rows="2" maxlength="1000">${esc(i.note)}</textarea></label>
    </div>
    <p class="error" role="alert"></p>
    <div class="dlg-foot"><button class="btn">Save</button><button type="button" class="btn danger" data-act="delete" data-table="inquiries" data-id="${i.id}">Delete</button></div>
  </form>`);
}

function openCustomer(c) {
  const orders = data.orders.filter((o) => o.customer_id === c.id);
  openDialog(`<form class="dlg" data-form="customer" data-id="${c.id}">
    ${dialogHead(esc(c.name))}
    <p class="pre">+${esc(c.country_code)} ${esc(c.phone)}${c.email ? `\n${esc(c.email)}` : ''}${c.address ? `\n${esc(c.address)}, ${esc(c.city)}, ${esc(c.state)} ${esc(c.pincode)}` : ''}</p>
    <div class="row">
      <a class="btn line" href="tel:+${esc(c.country_code)}${esc(c.phone)}">Call</a>
      <a class="btn line" target="_blank" rel="noopener" href="${esc(wa(c.phone, `Hi ${c.name}, this is Poise & Plush.`, c.country_code))}">WhatsApp</a>
    </div>
    <div><h3>Orders</h3>${orders.length ? `<ul class="plain">${orders.map(orderRow).join('')}</ul>` : '<p class="muted">No orders yet.</p>'}</div>
    <div class="form">
      <label class="wide">Set a new password<input name="password" type="text" minlength="8" required autocomplete="off" />
        <small>Use this if the customer forgot theirs. Call them on this number first to be sure it is really them, then ask them to change it after signing in.</small></label>
    </div>
    <p class="error" role="alert"></p>
    <div class="dlg-foot"><button class="btn">Save new password</button></div>
  </form>`);
}

let photos = [];
const sizeRow = (s = { size: '', stock: null }) => `<div>
  <input data-size placeholder="Size, e.g. M or 34B" aria-label="Size" maxlength="20" value="${esc(s.size)}" />
  <input data-stock type="number" min="0" step="1" inputmode="numeric" placeholder="Not counted" aria-label="Pieces in stock" value="${s.stock ?? ''}" />
  <button type="button" class="close" data-act="remove-size" aria-label="Remove size">✕</button></div>`;

function openProduct(p) {
  photos = [...(p?.images ?? [])];
  const cats = [...new Set([...data.settings.categories, ...(p ? [p.category] : [])])];
  openDialog(`<form class="dlg" data-form="product" data-id="${p?.id ?? ''}">
    ${dialogHead(p ? 'Edit product' : 'Add product')}
    <div><h3>Photos</h3><p class="small muted">Add as many photos as you like: you can pick several at once, or add more later. The first photo is the main one, and customers see the rest when they open the product. Upright photos (4:5) look best.</p><br /><div class="photos" id="photos"></div></div>
    <div class="form">
      <label class="wide">Product name<input name="name" required maxlength="120" value="${esc(p?.name)}" /></label>
      <label>Selling price (₹)<input name="price" type="number" min="1" step="1" inputmode="numeric" required value="${p?.price ?? ''}" /></label>
      <label>Original price (₹), optional<input name="mrp" type="number" min="1" step="1" inputmode="numeric" value="${p?.mrp ?? ''}" /></label>
      <label>Category<select name="category" required>${cats.map((c) => `<option ${c === p?.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
      <label>Label on the photo, optional<input name="badge" maxlength="30" value="${esc(p?.badge)}" placeholder="New arrival" /></label>
      <label class="wide">Short line under the name<input name="note" maxlength="200" value="${esc(p?.note)}" /></label>
      <label class="wide">Full description<textarea name="description" rows="5" maxlength="4000" placeholder="Fabric, fit, care instructions, country of origin">${esc(p?.description)}</textarea></label>
    </div>
    <div><h3>Sizes and stock</h3><p class="small muted">Leave stock empty if you do not want to count it. 0 shows as sold out.</p><br />
      <div class="sizes" id="sizes">${(p?.sizes ?? ['XS', 'S', 'M', 'L', 'XL'].map((size) => ({ size, stock: null }))).map(sizeRow).join('')}</div><br />
      <button type="button" class="btn line" data-act="add-size">Add size</button></div>
    <div class="form">
      <label class="check"><input name="active" type="checkbox" ${p?.active === false ? '' : 'checked'} />Show on the website</label>
      <label>Position in the list<input name="sort" type="number" step="1" value="${p?.sort ?? Math.max(0, ...data.products.map((x) => x.sort)) + 1}" /></label>
    </div>
    <p class="error" role="alert"></p>
    <div class="dlg-foot"><button class="btn">Save product</button>${p ? `<button type="button" class="btn danger" data-act="delete" data-table="products" data-id="${p.id}">Delete</button>` : ''}</div>
  </form>`);
  renderPhotos();
}
function renderPhotos(busy = 0) {
  if (!$('#photos')) return;
  $('#photos').innerHTML = photos.map((src, i) => `<div class="photo">${img(src)}<div>
      ${i ? `<button type="button" data-act="main-photo" data-i="${i}">Make main</button>` : '<span>Main</span>'}
      <button type="button" data-act="remove-photo" data-i="${i}" aria-label="Remove photo ${i + 1}">✕</button></div></div>`).join('') +
    `<label class="upload">${busy ? `Uploading ${busy}…` : photos.length ? '+ Add more photos' : '+ Add photos'}<input type="file" id="files" accept="image/*" multiple ${busy ? 'disabled' : ''} /></label>`;
}
/** Shrinks a photo so that the shop stays fast, then uploads it. */
async function upload(file, bucket = 'products') {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error(`${file.name} could not be read. Please use a JPG, PNG or WebP photo.`);
  }
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  // Browsers that cannot make WebP return PNG here, so ask those for JPEG instead.
  let blob = await new Promise((ok) => canvas.toBlob(ok, 'image/webp', 0.86));
  if (blob?.type !== 'image/webp') blob = await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.88));
  const path = `${crypto.randomUUID()}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`;
  await run(sb.storage.from(bucket).upload(path, blob, { contentType: blob.type, cacheControl: '31536000' }));
  return sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

/* ---------- Banner ---------- */
const BANNER_MB = 50;
let banner = null;
const bannerPreview = (b) => {
  if (!b.banner_url) return '<p class="muted">The original picture is showing.</p>';
  return b.banner_video
    ? `<video class="banner-media" src="${esc(b.banner_url)}" poster="${esc(b.banner_poster)}" controls muted playsinline preload="metadata"></video>`
    : `<img class="banner-media" src="${esc(b.banner_url)}" alt="Banner now on the website" />`;
};
function openBanner() {
  const { banner_url, banner_poster, banner_video } = data.settings;
  banner = { banner_url, banner_poster, banner_video };
  openDialog(`<form class="dlg" data-form="banner">
    ${dialogHead('Banner')}
    <div id="bannerPreview"></div>
    <div><label class="btn line upload-btn"><span id="bannerLabel">Choose a picture or video</span><input type="file" id="bannerFile" accept="image/*,video/mp4,video/webm" /></label></div>
    <p class="small muted">Picture, or MP4 or WebM video, up to ${BANNER_MB} MB. Upright (4:5) fits best. Videos play without sound and repeat. A short video of under 5 MB opens much faster on phones.</p>
    <p class="error" role="alert"></p>
    <div class="dlg-foot"><button class="btn">Save banner</button><button type="button" class="btn line" data-act="reset-banner">Use the original picture</button></div>
  </form>`);
  $('#bannerPreview').innerHTML = bannerPreview(banner);
}
/** Takes a still from the video. This also proves that browsers can play it. */
async function videoStill(file) {
  const video = document.createElement('video');
  const url = URL.createObjectURL(file);
  try {
    await new Promise((ok, fail) => {
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.onloadeddata = () => { video.currentTime = Math.min(0.1, (video.duration || 0) / 2); };
      video.onseeked = ok;
      video.onerror = fail;
      setTimeout(fail, 20000);
      video.src = url;
      video.load();
    });
    if (!video.videoWidth) throw new Error();
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    return await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.9));
  } catch {
    throw new Error('This video cannot be played in a web browser. Please save it as MP4 (H.264) and try again.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
/** Sends the video as it is and reports how much has gone up. */
async function uploadVideo(file, progress) {
  const { data: { session } } = await sb.auth.getSession();
  const path = `${crypto.randomUUID()}.${file.type === 'video/webm' ? 'webm' : 'mp4'}`;
  await new Promise((ok, fail) => {
    const x = new XMLHttpRequest();
    x.open('POST', `${SUPABASE_URL}/storage/v1/object/banner/${path}`);
    x.setRequestHeader('authorization', `Bearer ${session.access_token}`);
    x.setRequestHeader('apikey', SUPABASE_KEY);
    x.setRequestHeader('content-type', file.type);
    x.setRequestHeader('cache-control', 'max-age=31536000');
    x.upload.onprogress = (e) => progress(Math.round((e.loaded / e.total) * 100));
    x.onload = () => (x.status < 300 ? ok() : fail(new Error(x.status === 413 || x.responseText.includes('413') ? `The video is larger than ${BANNER_MB} MB.` : 'The video could not be uploaded. Please try again.')));
    x.onerror = () => fail(new Error('The upload stopped. Please check your internet connection and try again.'));
    x.send(file);
  });
  return sb.storage.from('banner').getPublicUrl(path).data.publicUrl;
}
async function chooseBanner(input) {
  const file = input.files[0];
  if (!file) return;
  const form = input.closest('form');
  const label = $('#bannerLabel', form);
  const buttons = form.querySelectorAll('button:not(.close)');
  const error = $('.error', form);
  const busy = (on) => { input.disabled = on; buttons.forEach((b) => { b.disabled = on; }); };
  const mine = banner;
  error.textContent = '';
  busy(true);
  label.textContent = 'Getting it ready…';
  try {
    if (file.size > BANNER_MB * 1024 * 1024) throw new Error(`This file is ${Math.ceil(file.size / 1048576)} MB. The limit is ${BANNER_MB} MB.`);
    const next = { banner_poster: '', banner_video: false };
    if (file.type.startsWith('video/')) {
      if (!['video/mp4', 'video/webm'].includes(file.type)) throw new Error('Please use an MP4 or WebM video.');
      const still = await videoStill(file);
      next.banner_url = await uploadVideo(file, (n) => { label.textContent = `Uploading ${n}%. Keep this open.`; });
      next.banner_poster = await upload(new File([still], 'still.jpg', { type: still.type }), 'banner');
      next.banner_video = true;
    } else {
      label.textContent = 'Uploading…';
      next.banner_url = await upload(file, 'banner');
    }
    if (mine !== banner || !form.isConnected) return;
    Object.assign(banner, next);
    $('#bannerPreview').innerHTML = bannerPreview(banner);
    toast('Uploaded. Press Save banner to show it on the website.');
  } catch (err) {
    error.textContent = err.message;
  }
  label.textContent = 'Choose a picture or video';
  input.value = '';
  busy(false);
}

function openOffer(o) {
  const map = Object.fromEntries(data.products.map((p) => [p.id, `${p.name} (${rupees(p.price)})`]));
  openDialog(`<form class="dlg" data-form="offer" data-id="${o?.id ?? ''}">
    ${dialogHead(o ? 'Edit offer' : 'Add offer')}
    <div class="form">
      <label class="wide">Offer name<input name="name" required maxlength="80" value="${esc(o?.name)}" /></label>
      <label>First piece<select name="product_a" required>${options(map, o?.product_a)}</select></label>
      <label>Second piece<select name="product_b" required>${options(map, o?.product_b)}</select><small>Choose the same piece twice for a “2 for” offer.</small></label>
      <label>Price for both (₹)<input name="price" type="number" min="1" step="1" inputmode="numeric" required value="${o?.price ?? ''}" /></label>
      <label class="check"><input name="active" type="checkbox" ${o?.active === false ? '' : 'checked'} />Offer is on</label>
    </div>
    <p class="error" role="alert"></p>
    <div class="dlg-foot"><button class="btn">Save offer</button>${o ? `<button type="button" class="btn danger" data-act="delete" data-table="offers" data-id="${o.id}">Delete</button>` : ''}</div>
  </form>`);
}

/* ---------- Saving ---------- */
const save = (table, id, row) => run(id ? sb.from(table).update(row).eq('id', id).select().single() : sb.from(table).insert(row).select().single());
const forms = {
  async login(f) {
    const { error } = await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
    if (error) throw new Error(/invalid/i.test(error.message) ? 'That email or password is not right.' : error.message);
    await enter();
  },
  async order(f, id) {
    await save('orders', id, { status: f.status, tracking: f.tracking.trim(), note: f.note.trim() });
    return 'Order saved.';
  },
  async inquiry(f, id) {
    await save('inquiries', id, { status: f.status, note: f.note.trim() });
    return 'Inquiry saved.';
  },
  async customer(f, id) {
    const { data: { session } } = await sb.auth.getSession();
    const r = await fetch('/api/customer-password', {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${session?.access_token}` }, body: JSON.stringify({ id, password: f.password }),
    });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'Could not change the password.');
    return 'New password saved.';
  },
  async product(f, id) {
    const sizes = [...document.querySelectorAll('#sizes > div')]
      .map((el) => ({ size: $('[data-size]', el).value.trim(), stock: $('[data-stock]', el).value === '' ? null : Math.max(0, Math.floor(Number($('[data-stock]', el).value))) }))
      .filter((s) => s.size);
    if (!sizes.length) throw new Error('Add at least one size. Use “Free size” if there is only one.');
    if (new Set(sizes.map((s) => s.size.toLowerCase())).size < sizes.length) throw new Error('The same size is listed twice.');
    if (f.active && !photos.length) throw new Error('Add at least one photo, or untick “Show on the website”.');
    if (f.mrp && Number(f.mrp) <= Number(f.price)) throw new Error('The original price must be higher than the selling price.');
    await save('products', id, {
      name: f.name.trim(), category: f.category, badge: f.badge.trim(), note: f.note.trim(), description: f.description.trim(),
      price: Number(f.price), mrp: f.mrp ? Number(f.mrp) : null, images: photos, sizes, active: Boolean(f.active), sort: Number(f.sort) || 0,
    });
    return 'Product saved. The website is updated.';
  },
  async offer(f, id) {
    const price = (x) => data.products.find((p) => p.id === x).price;
    if (Number(f.price) >= price(f.product_a) + price(f.product_b)) throw new Error('The offer must cost less than buying both pieces separately.');
    await save('offers', id, { name: f.name.trim(), product_a: f.product_a, product_b: f.product_b, price: Number(f.price), active: Boolean(f.active) });
    return 'Offer saved.';
  },
  async settings(f) {
    let whatsapp = f.whatsapp.replace(/\D/g, '').replace(/^0+/, '');
    if (whatsapp.length === 10) whatsapp = `91${whatsapp}`;
    if (whatsapp && !/^91[6-9]\d{9}$/.test(whatsapp)) throw new Error('Please enter a 10-digit Indian WhatsApp number.');
    const categories = [...new Set(f.categories.split(',').map((c) => c.trim()).filter(Boolean))];
    if (!categories.length) throw new Error('Add at least one category.');
    const orphan = data.products.find((p) => !categories.includes(p.category));
    if (orphan) throw new Error(`“${orphan.category}” is still used by ${orphan.name}. Move that product to another category first.`);
    await save('settings', 1, {
      announcement: f.announcement.trim(), whatsapp, phone: f.phone.trim(), email: f.email.trim(), categories, checkout_open: Boolean(f.checkout_open),
    });
    return 'Settings saved. The website is updated.';
  },
  async banner() {
    const old = [data.settings.banner_url, data.settings.banner_poster];
    const next = { ...banner };
    await save('settings', 1, next);
    // Clear out the files that are no longer used, so they do not fill up the storage
    const unused = old.filter((u) => u.includes('/banner/') && !Object.values(next).includes(u)).map((u) => u.split('/').pop());
    if (unused.length) await sb.storage.from('banner').remove(unused);
    return 'Banner saved. The website is updated.';
  },
  async password(f) {
    const { error } = await sb.auth.updateUser({ password: f.password });
    if (error) throw new Error(error.message);
    return 'Password changed.';
  },
};

document.addEventListener('submit', async (e) => {
  const form = e.target.closest('[data-form]');
  if (!form) return;
  e.preventDefault();
  const button = $('.btn:not([type="button"])', form.querySelector('.dlg-foot') ?? form);
  const error = $('.error', form);
  button.disabled = true;
  error.textContent = '';
  try {
    const message = await forms[form.dataset.form](Object.fromEntries(new FormData(form)), form.dataset.id);
    if (message) {
      dialog.close();
      await refresh();
      toast(message);
    }
  } catch (err) {
    error.textContent = err.message;
    error.scrollIntoView({ block: 'nearest' });
  }
  button.disabled = false;
});

/* ---------- Buttons ---------- */
const find = (table, id) => data[table].find((x) => x.id === id);
const actions = {
  retry: () => enter(),
  go({ id }) {
    Object.assign(view, { page: id, search: '' });
    history.replaceState(null, '', `#${id}`);
    render();
    scrollTo(0, 0);
    refresh().catch(() => {});
  },
  tab({ key, id }) {
    view[key] = id;
    view.search = '';
    render();
  },
  close: () => dialog.close(),
  order: ({ id }) => openOrder(find('orders', id)),
  inquiry: ({ id }) => openInquiry(find('inquiries', id)),
  customer: ({ id }) => openCustomer(find('customers', id)),
  product: ({ id }) => openProduct(id && find('products', id)),
  offer: ({ id }) => (data.products.length ? openOffer(id && find('offers', id)) : toast('Add a product first.')),
  'add-size': () => $('#sizes').insertAdjacentHTML('beforeend', sizeRow()),
  'remove-size': (_, el) => el.parentElement.remove(),
  banner: () => openBanner(),
  'reset-banner'() {
    Object.assign(banner, { banner_url: '', banner_poster: '', banner_video: false });
    $('#bannerPreview').innerHTML = bannerPreview(banner);
  },
  'remove-photo'({ i }) {
    photos.splice(i, 1);
    renderPhotos();
  },
  'main-photo'({ i }) {
    photos.unshift(...photos.splice(i, 1));
    renderPhotos();
  },
  async copy({ text }) {
    await navigator.clipboard.writeText(text);
    toast('Address copied.');
  },
  async delete({ table, id }) {
    const what = { products: 'this product and any offers that use it', offers: 'this offer', inquiries: 'this inquiry' }[table];
    if (!confirm(`Delete ${what}? This cannot be undone.`)) return;
    await run(sb.from(table).delete().eq('id', id));
    dialog.close();
    await refresh();
    toast('Deleted.');
  },
  async 'clear-tests'() {
    if (!confirm('Delete all test orders? Real orders are kept.')) return;
    await run(sb.from('orders').delete().eq('is_test', true));
    await refresh();
    toast('Test orders deleted.');
  },
  export() {
    const cell = (v) => {
      const s = String(v ?? '');
      // Stops a spreadsheet from running customer text as a formula
      return `"${(/^[=+\-@\t\r]/.test(s) && !/^\+\d[\d ]+$/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
    };
    const rows = [['Order', 'Date', 'Status', 'Test', 'Name', 'Phone', 'Email', 'Address', 'City', 'State', 'PIN', 'Items', 'Total', 'Payment ID', 'Tracking', 'Note'],
      ...data.orders.map((o) => [o.order_number, new Date(o.created_at).toLocaleString('en-IN'), ORDER_STATUS[o.status], o.is_test ? 'Yes' : '', o.name, `+${o.country_code} ${o.phone}`, o.email, o.address, o.city, o.state, o.pincode,
        o.items.map((i) => `${i.qty} x ${i.name} (${i.size})`).join('; '), o.total, o.payment_id, o.tracking, o.note])];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
    a.download = 'poise-and-plush-orders.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  async signout() {
    await sb.auth.signOut();
    renderLogin();
  },
};
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  try {
    await actions[el.dataset.act](el.dataset, el);
  } catch (err) {
    toast(err.message);
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id !== 'search') return;
  view.search = e.target.value;
  render();
});
document.addEventListener('change', async (e) => {
  if (e.target.id === 'bannerFile') return chooseBanner(e.target);
  if (e.target.id !== 'files') return;
  const files = [...e.target.files];
  const form = e.target.closest('form');
  const button = $('.dlg-foot .btn', form);
  const target = photos;
  button.disabled = true;
  for (const [i, file] of files.entries()) {
    renderPhotos(files.length - i);
    try {
      target.push(await upload(file));
    } catch (err) {
      toast(err.message);
    }
  }
  button.disabled = false;
  if (target === photos) renderPhotos();
});

// Keep new orders and inquiries coming in while the page is open
setInterval(() => {
  if (signedIn && !document.hidden && !dialog.open && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) refresh().catch(() => {});
}, 60000);

enter();
