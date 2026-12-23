const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '0.0.0.0';
const WEB_ROOT = path.join(__dirname, 'public');
const CONFIG_USER = process.env.KAVORA_USER || process.env.RESTRAERP_USER || 'owner';
const CONFIG_PASSWORD = process.env.KAVORA_PASSWORD || process.env.RESTRAERP_PASSWORD;
const LEGACY_STORE_DIR = path.join(os.homedir(), '.restraerp');
const DEFAULT_STORE_DIR = fs.existsSync(LEGACY_STORE_DIR) ? LEGACY_STORE_DIR : path.join(os.homedir(), '.kavora');
const STORE_DIR = process.env.KAVORA_DATA_DIR || process.env.RESTRAERP_DATA_DIR || DEFAULT_STORE_DIR;
const STORE_FILE = path.join(STORE_DIR, 'orders.json');
const PASSWORD_FILE = path.join(STORE_DIR, 'owner-password');
const ACCOUNT_FILE = path.join(STORE_DIR, 'owner-account.json');
const INSTALLATION_FILE = path.join(STORE_DIR, 'installation-registration.json');
const LICENSE_FILE = path.join(STORE_DIR, 'kavora-license.json');
const LICENSING_ORIGIN = 'https://www.engineersquare.in/api/licensing';
const LICENSING_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAumE2k3Mup+5lYP77gJyI
H/SpCLOT8F37B1VTmtoIlXr2P86R/cLoh4u76z7qLRBybIwyRJX2r2o0Wtv1TMsK
tCWKuZFP90mXuwF6+e5ce3ufqhpTFMVzw8eb+KGVXqcAe2KuB02Xp7O+fWnr3qhv
xMu9bP0PVYslMEhQ5hF6m9cMRz708srp4CqfxqDCkbkm9Ky9gj0/rkaRGT4LCVxs
nQ8kOjmf++1ths4U3QfILb7V2sTNsOEsEYWGBPE+kPbXLqLoqgYObbfY1X8pGFYc
IphKXkCetbNxvFRR1/at2/Q2iStjmt70+nH7qBJK4TZDU1c2NDmtBTIl4I63Pa9V
sym8iQ0bA5weiK45t2Z/oEkUW2+IJbBDJEbbX+xSONIFR9qJv798jQg/pHZKhaZS
sSBc/iWrvtFl/1RJl5jI5BI7/CG7qsSqaoydv/81ZVY3b/pJQJXzz5uRUm/8OLeB
iGZdUktYZKuf1SU+SKyjorb6Gjm6IFdw+npSwYP/fkt3AgMBAAE=
-----END PUBLIC KEY-----`;
const APP_VERSION = require('./package.json').version;
const clients = new Set();
const sessions = new Map();
const loginAttempts = new Map();
fs.mkdirSync(STORE_DIR, { recursive: true });
let ownerAccount = loadOwnerAccount();
let LOGIN_USER = ownerAccount?.username || CONFIG_USER;
let LOGIN_PASSWORD = CONFIG_PASSWORD || (ownerAccount?.legacy ? ownerAccount.password : undefined);
const initialPasswordCreated = false;
const SESSION_TTL = 1000 * 60 * 60 * 24 * 30;
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };

const defaultMenu = [
  { id: 'p1', name: 'Paneer Tikka', category: 'Starters', price: 280, color: 'coral' },
  { id: 'p2', name: 'Butter Chicken', category: 'Mains', price: 360, color: 'amber' },
  { id: 'p3', name: 'Dal Makhani', category: 'Mains', price: 260, color: 'sage' },
  { id: 'p4', name: 'Garlic Naan', category: 'Breads', price: 65, color: 'sand' },
  { id: 'p5', name: 'Jeera Rice', category: 'Mains', price: 180, color: 'mint' },
  { id: 'p6', name: 'Masala Chai', category: 'Drinks', price: 60, color: 'rose' },
  { id: 'p7', name: 'Gulab Jamun', category: 'Desserts', price: 110, color: 'plum' },
  { id: 'p8', name: 'Mango Lassi', category: 'Drinks', price: 120, color: 'lemon' }
];
let menu = defaultMenu;
let orders = loadOrders();
let inventory = [
  { id: 'i1', name: 'Paneer', category: 'Dairy', unit: 'kg', quantity: 7.5, minimum: 5, unitCost: 360 },
  { id: 'i2', name: 'Chicken, boneless', category: 'Meat', unit: 'kg', quantity: 4.2, minimum: 8, unitCost: 420 },
  { id: 'i3', name: 'Basmati rice', category: 'Grains', unit: 'kg', quantity: 26, minimum: 10, unitCost: 115 },
  { id: 'i4', name: 'Tomatoes', category: 'Produce', unit: 'kg', quantity: 3.8, minimum: 6, unitCost: 48 },
  { id: 'i5', name: 'Fresh cream', category: 'Dairy', unit: 'L', quantity: 2.4, minimum: 3, unitCost: 210 },
  { id: 'i6', name: 'Cooking oil', category: 'Pantry', unit: 'L', quantity: 15, minimum: 5, unitCost: 145 }
];
let suppliers = [
  { id: 's1', name: 'Mysore Fresh Farms', category: 'Produce & dairy', contact: '+91 98450 00112' },
  { id: 's2', name: 'Royal Poultry Co.', category: 'Poultry & meat', contact: '+91 98450 00126' },
  { id: 's3', name: 'South Grain Traders', category: 'Rice & pulses', contact: '+91 98450 00149' }
];
let customers = [
  { id: 'c1', name: 'Priya Nair', phone: '+91 98450 10011', visits: 12, segment: 'Regular guest' },
  { id: 'c2', name: 'Rohan Mehta', phone: '+91 98450 10027', visits: 8, segment: 'Member · Gold' },
  { id: 'c3', name: 'Ananya Rao', phone: '+91 98450 10033', visits: 5, segment: 'Regular guest' },
  { id: 'c4', name: 'Kabir Shah', phone: '+91 98450 10048', visits: 1, segment: 'New customer' }
];
let reservations = [
  { id: 'r1', guest: 'Kavya Rao', phone: '+91 98450 31012', date: new Date().setHours(19, 30, 0, 0), partySize: 4, status: 'Confirmed' },
  { id: 'r2', guest: 'Vikram Das', phone: '+91 98450 31108', date: new Date().setHours(20, 0, 0, 0), partySize: 2, status: 'Confirmed' },
  { id: 'r3', guest: 'Megha Nair', phone: '+91 98450 31201', date: new Date().setHours(20, 30, 0, 0), partySize: 6, status: 'Awaiting confirmation' }
];
let staff = [
  { id: 'u1', name: 'Arjun Sharma', role: 'Owner · Admin', active: true },
  { id: 'u2', name: 'Meera Iyer', role: 'Cashier', active: true },
  { id: 'u3', name: 'Dev Patel', role: 'Floor lead', active: true },
  { id: 'u4', name: 'Asha Kumar', role: 'Kitchen lead', active: true },
  { id: 'u5', name: 'Nikhil Rao', role: 'Chef', active: false }
];
let purchaseOrders = [
  { id: 'PO-2048', supplier: 'Mysore Fresh Farms', date: Date.now() - 2 * 60 * 60 * 1000, status: 'Received' },
  { id: 'PO-2047', supplier: 'Royal Poultry Co.', date: Date.now() - 24 * 60 * 60 * 1000, status: 'Pending delivery' },
  { id: 'PO-2046', supplier: 'South Grain Traders', date: Date.now() - 2 * 24 * 60 * 60 * 1000, status: 'Received' }
];
let settings = { restaurantName: 'The Saffron Table', outletName: 'Indiranagar · Outlet 01', phone: '+91 80 4567 8900', address: '100 Feet Road, Indiranagar, Bengaluru', gstin: '', taxRate: 5 };
loadWorkspace();

function loadOrders() {
  try { return JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')); }
  catch {
    return [
      seedOrder('T-04', 'Table 04', [{ name: 'Paneer Tikka', qty: 2, note: 'Medium spice' }, { name: 'Garlic Naan', qty: 3 }], 'preparing', 4),
      seedOrder('T-08', 'Table 08', [{ name: 'Butter Chicken', qty: 1 }, { name: 'Jeera Rice', qty: 2 }], 'new', 2),
      seedOrder('TK-21', 'Takeaway', [{ name: 'Dal Makhani', qty: 1 }, { name: 'Garlic Naan', qty: 2 }], 'ready', 1)
    ];
  }
}
function loadOwnerAccount() {
  if (CONFIG_PASSWORD) return { username: CONFIG_USER, password: CONFIG_PASSWORD, legacy: true, managedByEnvironment: true };
  try {
    const account = JSON.parse(fs.readFileSync(ACCOUNT_FILE, 'utf8'));
    if (account && typeof account.username === 'string' && typeof account.salt === 'string' && typeof account.passwordHash === 'string') return account;
  } catch {}
  try {
    const password = fs.readFileSync(PASSWORD_FILE, 'utf8').trim();
    if (password) return { username: CONFIG_USER, password, legacy: true };
  } catch {}
  return null;
}
function deviceIdentifier() {
  let machine = os.hostname();
  try {
    if (process.platform === 'darwin') {
      const text = execFileSync('/usr/sbin/ioreg', ['-rd1', '-c', 'IOPlatformExpertDevice'], { encoding: 'utf8', timeout: 3000 });
      machine = text.match(/"IOPlatformUUID"\s*=\s*"([^"]+)"/)?.[1] || machine;
    } else if (process.platform === 'win32') {
      machine = execFileSync('reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid'], { encoding: 'utf8', timeout: 3000 }).match(/MachineGuid\s+REG_SZ\s+(.+)/i)?.[1]?.trim() || machine;
    } else {
      machine = fs.readFileSync('/etc/machine-id', 'utf8').trim() || machine;
    }
  } catch {}
  return crypto.createHash('sha256').update(`Kavora/${process.platform}-device/v1/${machine.replaceAll('-', '').toLowerCase()}`).digest('hex');
}
function savePrivateJson(file, value) {
  fs.mkdirSync(STORE_DIR, { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(value), { mode: 0o600 });
  fs.renameSync(temporary, file);
  try { fs.chmodSync(file, 0o600); } catch {}
}
function readInstallation() {
  try { return JSON.parse(fs.readFileSync(INSTALLATION_FILE, 'utf8')); } catch { return null; }
}
function validLicense(signed, installation = readInstallation()) {
  try {
    if (!signed || typeof signed.payloadJson !== 'string' || typeof signed.signature !== 'string') return false;
    const payload = JSON.parse(signed.payloadJson);
    if (JSON.stringify(payload) !== JSON.stringify(signed.payload) || payload.productId !== 'kavora' || payload.kind !== 'license' || payload.installationId !== installation?.installationId || payload.deviceId !== deviceIdentifier()) return false;
    if (!Number.isFinite(Date.parse(payload.expiresAtUtc)) || Date.parse(payload.expiresAtUtc) <= Date.now()) return false;
    return crypto.verify('sha256', Buffer.from(signed.payloadJson), { key: LICENSING_PUBLIC_KEY, padding: crypto.constants.RSA_PKCS1_PSS_PADDING, saltLength: 32 }, Buffer.from(signed.signature, 'base64'));
  } catch { return false; }
}
function loadLicense() {
  try { const license = JSON.parse(fs.readFileSync(LICENSE_FILE, 'utf8')); return validLicense(license) ? license : null; } catch { return null; }
}
async function licensingRequest(action, body) {
  const response = await fetch(`${LICENSING_ORIGIN}/${action}`, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000), headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body) });
  const value = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof value.message === 'string' ? value.message : 'Engineer Square activation is unavailable. Please try again.');
  return value;
}
function activationCredentials(installation = readInstallation()) {
  if (!installation?.installationId || !installation?.token) throw new Error('Register this computer before entering an activation code.');
  return { productId: 'kavora', installationId: installation.installationId, deviceId: deviceIdentifier(), token: installation.token };
}
function licensingPlatform() {
  if (process.platform === 'darwin') return 'macos';
  if (process.platform === 'win32') return 'windows';
  return null;
}
async function ensureRegistered(installation) {
  if (!installation?.customerName || !installation?.email) throw new Error('Register this computer with Engineer Square first.');
  if (!licensingPlatform()) throw new Error('Computer activation is currently available for Windows and macOS.');
  return licensingRequest('register', { ...activationCredentials(installation), customerName: installation.customerName, email: installation.email, phone: installation.phone || '', businessName: installation.businessName || '', platform: licensingPlatform(), machineName: os.hostname(), osVersion: `${os.type()} ${os.release()}`, architecture: process.arch, appVersion: APP_VERSION, installedAt: installation.installedAt, consent: true });
}
function saveOwnerAccount(username, password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const account = { username, salt, passwordHash: crypto.scryptSync(password, salt, 64).toString('hex') };
  const temporary = `${ACCOUNT_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(account), { mode: 0o600 });
  fs.renameSync(temporary, ACCOUNT_FILE);
  try { fs.chmodSync(ACCOUNT_FILE, 0o600); } catch {}
  ownerAccount = account;
  LOGIN_USER = username;
  LOGIN_PASSWORD = undefined;
}
function seedOrder(table, label, items, status, minutes) {
  const lines = items.map(item => ({ ...item, id: crypto.randomUUID(), price: menu.find(menuItem => menuItem.name === item.name)?.price || 0 }));
  const subtotal = lines.reduce((sum, item) => sum + item.price * item.qty, 0);
  const taxAmount = Math.round(subtotal * 0.05);
  return { id: crypto.randomUUID(), number: `#${Math.floor(1000 + Math.random() * 8999)}`, table, label, items: lines, subtotal, taxRate: 5, taxAmount, grandTotal: subtotal + taxAmount, status, paid: false, createdAt: Date.now() - minutes * 60000, updatedAt: Date.now() };
}
function persist() {
  fs.mkdirSync(STORE_DIR, { recursive: true });
  fs.writeFileSync(STORE_FILE, JSON.stringify(orders, null, 2));
  fs.writeFileSync(path.join(STORE_DIR, 'workspace.json'), JSON.stringify({ menu, inventory, suppliers, customers, reservations, staff, purchaseOrders, settings }, null, 2));
}
function loadWorkspace() {
  try {
    const saved = JSON.parse(fs.readFileSync(path.join(STORE_DIR, 'workspace.json'), 'utf8'));
    if (Array.isArray(saved.orders)) orders = saved.orders;
    if (saved.menu) menu = saved.menu;
    if (saved.inventory) inventory = saved.inventory;
    if (saved.suppliers) suppliers = saved.suppliers;
    if (saved.customers) customers = saved.customers;
    if (saved.reservations) reservations = saved.reservations;
    if (saved.staff) staff = saved.staff;
    if (saved.purchaseOrders) purchaseOrders = saved.purchaseOrders;
    if (saved.settings) settings = saved.settings;
  } catch {}
}
function snapshot() { return { orders, menu, inventory, suppliers, customers, reservations, staff, purchaseOrders, settings, serverTime: Date.now() }; }
function broadcast() {
  const frame = `event: state\ndata: ${JSON.stringify(snapshot())}\n\n`;
  for (const res of clients) res.write(frame);
}
function send(res, status, data) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}
function cookieValue(req, name) {
  const cookie = (req.headers.cookie || '').split(';').map(value => value.trim()).find(value => value.startsWith(`${name}=`));
  return cookie ? decodeURIComponent(cookie.slice(name.length + 1)) : '';
}
function currentSession(req) {
  const token = cookieValue(req, 'kavora_session');
  const session = sessions.get(token);
  if (!session || session.expiresAt < Date.now()) { if (token) sessions.delete(token); return null; }
  return { token, ...session };
}
function credentialsMatch(user, password) {
  const expectedUser = Buffer.from(LOGIN_USER);
  const enteredUser = Buffer.from(String(user || ''));
  const enteredPassword = Buffer.from(String(password || ''));
  if (expectedUser.length !== enteredUser.length || !crypto.timingSafeEqual(expectedUser, enteredUser)) return false;
  if (ownerAccount && !ownerAccount.legacy) {
    const expected = Buffer.from(ownerAccount.passwordHash, 'hex');
    const entered = crypto.scryptSync(String(password || ''), ownerAccount.salt, expected.length);
    return expected.length === entered.length && crypto.timingSafeEqual(expected, entered);
  }
  const expectedPassword = Buffer.from(LOGIN_PASSWORD || '');
  return expectedPassword.length === enteredPassword.length && crypto.timingSafeEqual(expectedPassword, enteredPassword);
}
function isLocalPasswordResetRequest(req) {
  const address = req.socket.remoteAddress || '';
  const loopback = address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1';
  const behindProxy = req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || req.headers['forwarded'];
  return loopback && !behindProxy;
}
function updateOwnerPassword(password) {
  fs.mkdirSync(STORE_DIR, { recursive: true });
  if (ownerAccount && !ownerAccount.legacy) {
    saveOwnerAccount(LOGIN_USER, password);
    sessions.clear();
    for (const client of clients) client.end();
    clients.clear();
    return;
  }
  const temporary = `${PASSWORD_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, password, { mode: 0o600 });
  fs.renameSync(temporary, PASSWORD_FILE);
  try { fs.chmodSync(PASSWORD_FILE, 0o600); } catch {}
  LOGIN_PASSWORD = password;
  sessions.clear();
  for (const client of clients) client.end();
  clients.clear();
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > 1000000) reject(new Error('Request too large')); });
    req.on('end', () => { try { resolve(JSON.parse(body || '{}')); } catch { reject(new Error('Invalid JSON')); } });
    req.on('error', reject);
  });
}
function localAddresses() {
  const found = [];
  for (const entries of Object.values(os.networkInterfaces())) for (const item of entries || []) {
    if (item.family === 'IPv4' && !item.internal) found.push(item.address);
  }
  return found;
}
function safeStaticPath(urlPath) {
  const pathname = decodeURIComponent(urlPath.split('?')[0]);
  const target = path.resolve(WEB_ROOT, `.${pathname === '/' ? '/index.html' : pathname}`);
  return target.startsWith(WEB_ROOT + path.sep) || target === path.join(WEB_ROOT, 'index.html') ? target : null;
}

async function handle(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'OPTIONS') { res.writeHead(405); return res.end(); }
  if (url.pathname === '/api/auth/local-reset' && req.method === 'POST') {
    if (!isLocalPasswordResetRequest(req)) return send(res, 403, { error: 'Password reset is available only on the host computer.' });
    if (CONFIG_PASSWORD) return send(res, 409, { error: 'This workspace password is managed by its environment configuration.' });
    try {
      const body = await readBody(req);
      const password = String(body.password || '');
      if (password.length < 5 || password.length > 128) return send(res, 400, { error: 'Choose a password between 5 and 128 characters.' });
      updateOwnerPassword(password);
      const secure = process.env.NODE_ENV === 'production' || req.headers['x-forwarded-proto'] === 'https' || req.socket.encrypted ? '; Secure' : '';
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'set-cookie': `kavora_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}` });
      return res.end(JSON.stringify({ ok: true, message: 'Owner password reset. Sign in with the new password.' }));
    } catch (error) { return send(res, 400, { error: error.message }); }
  }
  if (url.pathname === '/api/setup' && req.method === 'GET') {
    const installation = readInstallation();
    const licensed = Boolean(loadLicense());
    return send(res, 200, { registrationRequired: !ownerAccount, activationRequired: !ownerAccount && !licensed, activationPending: !ownerAccount && !licensed && Boolean(installation) });
  }
  if (url.pathname.startsWith('/api/activation/') && req.method === 'POST') {
    if (!isLocalPasswordResetRequest(req)) return send(res, 403, { error: 'Activation is available only on the restaurant host computer.' });
    if (ownerAccount) return send(res, 409, { error: 'This computer is already set up.' });
    try {
      const body = await readBody(req);
      const action = url.pathname.slice('/api/activation/'.length);
      if (action === 'register') {
        if (!licensingPlatform()) return send(res, 400, { error: 'Computer activation is currently available for Windows and macOS.' });
        if (body.consent !== true) return send(res, 400, { error: 'Please agree to register this computer with Engineer Square.' });
        const customerName = String(body.customerName || '').trim();
        const email = String(body.email || '').trim();
        const phone = String(body.phone || '').trim();
        const businessName = String(body.businessName || '').trim();
        if (!customerName || customerName.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200 || phone.length > 40 || businessName.length > 160) return send(res, 400, { error: 'Enter a valid name and email address.' });
        let installation = readInstallation();
        if (!installation) {
          installation = { installationId: crypto.randomUUID().replaceAll('-', ''), token: crypto.randomBytes(32).toString('hex'), installedAt: new Date().toISOString() };
          savePrivateJson(INSTALLATION_FILE, installation);
        }
        Object.assign(installation, { customerName, email, phone, businessName, registeredLocallyAt: new Date().toISOString() });
        savePrivateJson(INSTALLATION_FILE, installation);
        const result = await licensingRequest('register', { productId: 'kavora', installationId: installation.installationId, deviceId: deviceIdentifier(), token: installation.token, customerName, email, phone, businessName, platform: licensingPlatform(), machineName: os.hostname(), osVersion: `${os.type()} ${os.release()}`, architecture: process.arch, appVersion: APP_VERSION, installedAt: installation.installedAt, consent: true });
        return send(res, 200, { ok: true, status: result.status || 'pending', message: 'Computer registered. An Engineer Square administrator will issue your five-digit activation code.' });
      }
      const credentials = activationCredentials();
      if (action === 'status') {
        await ensureRegistered(readInstallation());
        const result = await licensingRequest('status', credentials);
        if (result.licenseJson) {
          const license = JSON.parse(result.licenseJson);
          if (validLicense(license)) savePrivateJson(LICENSE_FILE, license);
        }
        return send(res, 200, { ok: true, status: result.status, message: result.status === 'activated' ? 'This computer is activated.' : result.status === 'revoked' ? 'This computer was revoked. Contact Engineer Square.' : 'Approval is pending. Ask Engineer Square for your five-digit code.' });
      }
      if (action === 'redeem') {
        const code = String(body.code || '').trim();
        if (!/^[1-9][0-9]{4}$/.test(code)) return send(res, 400, { error: 'Enter the five-digit activation code supplied by Engineer Square.' });
        await ensureRegistered(readInstallation());
        const result = await licensingRequest('activate', { ...credentials, code });
        const license = JSON.parse(result.licenseJson || '{}');
        if (!validLicense(license)) return send(res, 502, { error: 'Engineer Square returned a licence that could not be verified on this computer.' });
        savePrivateJson(LICENSE_FILE, license);
        return send(res, 200, { ok: true, activated: true, message: 'Computer activated. Create your Kavora owner account to continue.' });
      }
      return send(res, 404, { error: 'Unknown activation action.' });
    } catch (error) { return send(res, 400, { error: error.message || 'Could not reach Engineer Square. Check the internet and try again.' }); }
  }
  if (url.pathname === '/api/register' && req.method === 'POST') {
    if (!isLocalPasswordResetRequest(req)) return send(res, 403, { error: 'Initial registration is available only on the host computer.' });
    if (CONFIG_PASSWORD) return send(res, 409, { error: 'This workspace account is managed by its environment configuration.' });
    if (ownerAccount) return send(res, 409, { error: 'An owner account is already registered. Please sign in.' });
    if (!loadLicense()) return send(res, 403, { error: 'Activate this computer with Engineer Square before creating the owner account.' });
    try {
      const body = await readBody(req);
      if (ownerAccount) return send(res, 409, { error: 'An owner account is already registered. Please sign in.' });
      const username = String(body.phone || '').trim().replace(/[\s().-]/g, '');
      const password = String(body.password || '');
      if (!/^\+?[0-9]{10,15}$/.test(username)) return send(res, 400, { error: 'Enter a valid phone number using 10 to 15 digits.' });
      if (password.length < 5 || password.length > 128) return send(res, 400, { error: 'Choose a password between 5 and 128 characters.' });
      saveOwnerAccount(username, password);
      return send(res, 201, { ok: true, username, message: 'Owner account created. Sign in to your restaurant workspace.' });
    } catch (error) { return send(res, 400, { error: error.message }); }
  }
  if (url.pathname === '/api/session' && req.method === 'GET') {
    const session = currentSession(req);
    return session ? send(res, 200, { user: session.user }) : send(res, 401, { error: 'Sign in to your restaurant workspace.' });
  }
  if (url.pathname === '/api/login' && req.method === 'POST') {
    try {
      if (!ownerAccount && !CONFIG_PASSWORD) return send(res, 403, { error: 'Complete computer activation and owner setup first.' });
      const body = await readBody(req);
      const ip = req.headers['x-real-ip'] || req.socket.remoteAddress || 'unknown';
      const attempts = loginAttempts.get(ip) || { count: 0, since: Date.now() };
      if (Date.now() - attempts.since > 15 * 60 * 1000) { attempts.count = 0; attempts.since = Date.now(); }
      if (attempts.count >= 10) return send(res, 429, { error: 'Too many sign-in attempts. Wait 15 minutes and try again.' });
      if (!credentialsMatch(body.user, body.password)) { attempts.count += 1; loginAttempts.set(ip, attempts); return send(res, 401, { error: 'The username or password is incorrect.' }); }
      loginAttempts.delete(ip);
      const token = crypto.randomBytes(32).toString('base64url');
      sessions.set(token, { user: LOGIN_USER, expiresAt: Date.now() + SESSION_TTL });
      const secure = process.env.NODE_ENV === 'production' || req.headers['x-forwarded-proto'] === 'https' || req.socket.encrypted ? '; Secure' : '';
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'set-cookie': `kavora_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL / 1000}${secure}` });
      return res.end(JSON.stringify({ user: LOGIN_USER }));
    } catch (error) { return send(res, 400, { error: error.message }); }
  }
  if (url.pathname === '/api/logout' && req.method === 'POST') {
    const session = currentSession(req); if (session) sessions.delete(session.token);
    const secure = process.env.NODE_ENV === 'production' || req.headers['x-forwarded-proto'] === 'https' || req.socket.encrypted ? '; Secure' : '';
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'set-cookie': `kavora_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}` });
    return res.end('{"ok":true}');
  }
  if (url.pathname.startsWith('/api/') && !currentSession(req)) return send(res, 401, { error: 'Sign in to your restaurant workspace.' });
  if (url.pathname === '/api/state' && req.method === 'GET') return send(res, 200, snapshot());
  if (url.pathname === '/api/network' && req.method === 'GET') return send(res, 200, { port: PORT, addresses: localAddresses(), host: os.hostname() });
  if (url.pathname === '/api/events' && req.method === 'GET') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
    res.write(`event: state\ndata: ${JSON.stringify(snapshot())}\n\n`);
    clients.add(res);
    const heartbeat = setInterval(() => res.write(': keep-alive\n\n'), 25000);
    req.on('close', () => { clearInterval(heartbeat); clients.delete(res); }); return;
  }
  if (url.pathname === '/api/orders' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      if (!Array.isArray(body.items) || body.items.length === 0) return send(res, 400, { error: 'Add at least one item.' });
      const idempotencyKey = String(body.idempotencyKey || '').slice(0, 100);
      const duplicate = idempotencyKey && orders.find(item => item.idempotencyKey === idempotencyKey);
      if (duplicate) return send(res, 200, duplicate);
      const lines = body.items.map(item => {
        const product = menu.find(entry => entry.id === item.id);
        const quantity = Number(item.qty);
        if (!product || product.active === false || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) throw new Error('One of the menu items or quantities is invalid or unavailable.');
        return { id: crypto.randomUUID(), menuItemId: product.id, name: product.name, category: product.category, price: product.price, qty: quantity, note: String(item.note || '').slice(0, 300) };
      });
      const subtotal = lines.reduce((sum, item) => sum + item.price * item.qty, 0);
      const taxRate = Number(settings.taxRate) || 0;
      const taxAmount = Math.round(subtotal * taxRate / 100);
      const order = { id: crypto.randomUUID(), idempotencyKey, number: `#${Math.floor(1000 + Math.random() * 8999)}`, table: body.table || 'Takeaway', label: body.table ? `Table ${String(body.table).slice(0, 16)}` : 'Takeaway', items: lines, subtotal, taxRate, taxAmount, grandTotal: subtotal + taxAmount, note: String(body.note || '').slice(0, 500), status: 'new', paid: false, createdAt: Date.now(), updatedAt: Date.now() };
      orders.unshift(order); persist(); broadcast(); return send(res, 201, order);
    } catch (error) { return send(res, 400, { error: error.message }); }
  }
  const match = url.pathname.match(/^\/api\/orders\/([^/]+)$/);
  if (match && req.method === 'PATCH') {
    try {
      const body = await readBody(req); const order = orders.find(item => item.id === match[1]);
      if (!order) return send(res, 404, { error: 'Order not found.' });
      if (['new', 'preparing', 'ready', 'served'].includes(body.status)) order.status = body.status;
      if (body.paid === true && !order.paid) {
        if (!['Cash', 'UPI', 'Card'].includes(body.paymentMethod)) return send(res, 400, { error: 'Choose a payment method.' });
        order.payment = { id: crypto.randomUUID(), method: body.paymentMethod, amount: order.grandTotal ?? order.items.reduce((sum, item) => sum + item.price * item.qty, 0), paidAt: Date.now() };
        order.paid = true;
      }
      order.updatedAt = Date.now(); persist(); broadcast(); return send(res, 200, order);
    } catch (error) { return send(res, 400, { error: error.message }); }
  }
  const collectionMatch = url.pathname.match(/^\/api\/(menu|inventory|suppliers|customers|reservations|staff|purchase-orders)(?:\/([^/]+))?$/);
  if (collectionMatch) {
    const name = collectionMatch[1];
    const id = collectionMatch[2] ? decodeURIComponent(collectionMatch[2]) : '';
    const collection = ({ menu, inventory, suppliers, customers, reservations, staff, 'purchase-orders': purchaseOrders })[name];
    const allowed = {
      menu: ['name', 'category', 'price', 'color', 'active'],
      inventory: ['name', 'category', 'unit', 'quantity', 'minimum', 'unitCost'],
      suppliers: ['name', 'category', 'contact'],
      customers: ['name', 'phone', 'email', 'notes'],
      reservations: ['guest', 'phone', 'date', 'partySize', 'status', 'table', 'notes'],
      staff: ['name', 'role', 'active'],
      'purchase-orders': ['supplier', 'date', 'status', 'items', 'total']
    }[name];
    if (req.method === 'GET' && !id) return send(res, 200, collection);
    if (req.method === 'POST' && !id) {
      try {
        const body = await readBody(req);
        if (!String(body.name || body.supplier || body.guest || '').trim()) return send(res, 400, { error: 'A name is required.' });
        const record = { ...Object.fromEntries(allowed.filter(key => body[key] !== undefined).map(key => [key, body[key]])), id: crypto.randomUUID(), updatedAt: Date.now() };
        if (name === 'menu' && (!Number.isFinite(Number(record.price)) || Number(record.price) < 0 || !record.category)) return send(res, 400, { error: 'Menu items need a category and a non-negative price.' });
        if (name === 'inventory' && (![record.quantity, record.minimum, record.unitCost].every(value => Number.isFinite(Number(value)) && Number(value) >= 0))) return send(res, 400, { error: 'Stock quantities and cost must be zero or greater.' });
        if (name === 'reservations' && (!Number.isFinite(Number(record.date)) || !Number.isInteger(Number(record.partySize)) || Number(record.partySize) < 1 || Number(record.partySize) > 50)) return send(res, 400, { error: 'Choose an arrival time and a party size between 1 and 50.' });
        collection.unshift(record); persist(); broadcast(); return send(res, 201, record);
      } catch (error) { return send(res, 400, { error: error.message }); }
    }
    if ((req.method === 'PATCH' || req.method === 'DELETE') && id) {
      const index = collection.findIndex(record => record.id === id);
      if (index < 0) return send(res, 404, { error: 'Record not found.' });
      if (req.method === 'DELETE') collection.splice(index, 1);
      else {
        try {
          const body = await readBody(req);
          const changes = Object.fromEntries(allowed.filter(key => body[key] !== undefined).map(key => [key, body[key]]));
          if (name === 'menu' && changes.price !== undefined && (!Number.isFinite(Number(changes.price)) || Number(changes.price) < 0)) return send(res, 400, { error: 'Menu price must be zero or greater.' });
          if (name === 'inventory') for (const key of ['quantity', 'minimum', 'unitCost']) if (changes[key] !== undefined && (!Number.isFinite(Number(changes[key])) || Number(changes[key]) < 0)) return send(res, 400, { error: 'Stock quantities and cost must be zero or greater.' });
          if (name === 'reservations' && changes.partySize !== undefined && (!Number.isInteger(Number(changes.partySize)) || Number(changes.partySize) < 1 || Number(changes.partySize) > 50)) return send(res, 400, { error: 'Party size must be between 1 and 50.' });
          Object.assign(collection[index], changes, { updatedAt: Date.now() });
        } catch (error) { return send(res, 400, { error: error.message }); }
      }
      persist(); broadcast(); return send(res, 200, req.method === 'DELETE' ? { ok: true } : collection[index]);
    }
  }
  if (url.pathname === '/api/settings' && req.method === 'PATCH') {
    try {
      const body = await readBody(req);
      for (const key of ['restaurantName', 'outletName', 'phone', 'address', 'gstin']) if (body[key] !== undefined) settings[key] = String(body[key]);
      if (body.taxRate !== undefined) {
        const rate = Number(body.taxRate);
        if (!Number.isFinite(rate) || rate < 0 || rate > 100) return send(res, 400, { error: 'Tax rate must be between 0 and 100 percent.' });
        settings.taxRate = rate;
      }
      persist(); broadcast(); return send(res, 200, settings);
    } catch (error) { return send(res, 400, { error: error.message }); }
  }
  const file = safeStaticPath(url.pathname);
  if (!file) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (error, data) => {
    if (error) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, {
      'content-type': MIME[path.extname(file)] || 'application/octet-stream',
      'cache-control': 'no-store',
      'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'same-origin'
    }); res.end(data);
  });
}

function startServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => { handle(req, res).catch(error => { if (!res.headersSent) send(res, 500, { error: error.message }); else res.end(); }); });
    server.once('error', reject);
    server.listen(PORT, HOST, () => { server.removeListener('error', reject); resolve(server); });
  });
}

if (require.main === module) startServer().then(() => {
  console.log(`Kavora server listening on http://${HOST}:${PORT}`);
  if (initialPasswordCreated) console.log(`First-run owner password: ${LOGIN_PASSWORD} (stored in ${path.join(STORE_DIR, 'owner-password')})`);
}).catch(error => { console.error(error); process.exit(1); });
module.exports = { startServer, initialUser: LOGIN_USER, initialPassword: LOGIN_PASSWORD, initialPasswordCreated };
