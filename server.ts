import crypto from 'crypto';
import fs from 'fs';
import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import zlib from 'zlib';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const JWT_SECRET = process.env.JWT_SECRET_KEY || crypto.randomBytes(32).toString('hex');
const INACTIVITY_TIMEOUT_SECONDS = Number(process.env.SESSION_INACTIVITY_MINUTES || 15) * 60;
const ROOT_DIR = path.resolve(process.cwd());
const DB_PATH = path.resolve(ROOT_DIR, 'retinacare.db');

const DELIVERABLE_ROOTS = ['database', 'backend_flask', 'mobile_flutter', 'docs'] as const;
const DELIVERABLE_SINGLE_FILES = ['README.md'] as const;

type RoleName = 'clinician' | 'ophthalmologist' | 'admin';

interface RoleRow {
  id: number;
  name: RoleName;
  description: string;
  permissions: string;
}

interface UserRow {
  id: string;
  full_name: string;
  email: string;
  phone_number: string | null;
  medical_license_id: string;
  clinic_name: string;
  password_hash: string;
  role_id: number;
  role_name?: RoleName;
  role_permissions?: string;
  is_verified: number;
  is_active: number;
  pin_hash: string | null;
  biometric_enabled: number;
  last_login_at: string | null;
  created_at: string;
}

interface OtpRow {
  id: string;
  user_id: string;
  channel: 'email' | 'sms';
  destination: string;
  purpose: 'account_activation' | 'password_reset';
  code_hash: string;
  preview_code: string | null;
  attempts: number;
  max_attempts: number;
  expires_at: number;
  consumed_at: number | null;
  created_at: string;
}

interface SessionRow {
  id: string;
  user_id: string;
  access_jti: string;
  refresh_jti: string;
  device_name: string;
  device_os: string;
  ip_address: string;
  is_revoked: number;
  revoked_reason: string | null;
  last_activity_at: number;
  expires_at: number;
  created_at: string;
}

interface PatientRow {
  id: string;
  patient_code: string;
  full_name: string;
  age: number;
  sex: 'Male' | 'Female' | 'Other';
  phone_number: string | null;
  diabetes_type: 'Type 1' | 'Type 2' | 'Gestational' | 'Prediabetes';
  diabetes_duration_years: number;
  hba1c_percentage: number | null;
  treatment_regimen: string | null;
  clinical_notes: string | null;
  created_by: string;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

interface AuditLogRow {
  id: string;
  user_id: string | null;
  actor_email: string | null;
  actor_role: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  status: 'SUCCESS' | 'FAILURE';
  ip_address: string;
  details: string;
  created_at: string;
}

interface JwtPayload {
  sub: string;
  role: RoleName;
  sid: string;
  jti: string;
  type: 'access' | 'refresh';
  exp: number;
}

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');

db.exec(`
  CREATE TABLE IF NOT EXISTS roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL,
    permissions TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone_number TEXT UNIQUE,
    medical_license_id TEXT NOT NULL UNIQUE,
    clinic_name TEXT NOT NULL DEFAULT 'RetinaCare Screening Clinic',
    password_hash TEXT NOT NULL,
    role_id INTEGER NOT NULL REFERENCES roles(id),
    is_verified INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    pin_hash TEXT,
    biometric_enabled INTEGER NOT NULL DEFAULT 0,
    last_login_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS otp_verifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    channel TEXT NOT NULL,
    destination TEXT NOT NULL,
    purpose TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    preview_code TEXT,
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 5,
    expires_at INTEGER NOT NULL,
    consumed_at INTEGER,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS patients (
    id TEXT PRIMARY KEY,
    patient_code TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    age INTEGER NOT NULL,
    sex TEXT NOT NULL,
    phone_number TEXT,
    diabetes_type TEXT NOT NULL,
    diabetes_duration_years REAL NOT NULL,
    hba1c_percentage REAL,
    treatment_regimen TEXT,
    clinical_notes TEXT,
    created_by TEXT NOT NULL REFERENCES users(id),
    updated_by TEXT REFERENCES users(id),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    access_jti TEXT NOT NULL UNIQUE,
    refresh_jti TEXT NOT NULL UNIQUE,
    device_name TEXT NOT NULL,
    device_os TEXT NOT NULL,
    ip_address TEXT NOT NULL,
    is_revoked INTEGER NOT NULL DEFAULT 0,
    revoked_reason TEXT,
    last_activity_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS token_blacklist (
    id TEXT PRIMARY KEY,
    jti TEXT NOT NULL UNIQUE,
    token_type TEXT NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    revoked_at TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    actor_email TEXT,
    actor_role TEXT,
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL,
    resource_id TEXT,
    status TEXT NOT NULL,
    ip_address TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
  );
`);

function seedRoles() {
  const now = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO roles (name, description, permissions, created_at)
    VALUES (?, ?, ?, ?)
  `);
  stmt.run(
    'clinician',
    'Primary screening clinician managing patient demographics and intake',
    JSON.stringify(['patient:create', 'patient:read', 'patient:update', 'session:manage']),
    now,
  );
  stmt.run(
    'ophthalmologist',
    'Specialist clinician with full patient record view and edit privileges',
    JSON.stringify(['patient:create', 'patient:read', 'patient:update', 'session:manage']),
    now,
  );
  stmt.run(
    'admin',
    'System administrator for role oversight and audit log review',
    JSON.stringify(['patient:create', 'patient:read', 'patient:update', 'session:manage', 'audit:read', 'user:manage']),
    now,
  );
}
seedRoles();

function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecret(secret: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(secret, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function hashOtp(code: string): string {
  return crypto.createHash('sha256').update(code).digest('hex');
}

function b64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function signJwt(payload: Omit<JwtPayload, 'exp'>, ttlSeconds: number): string {
  const header = b64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const fullPayload: JwtPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const body = b64Url(JSON.stringify(fullPayload));
  const sig = b64Url(crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest());
  return `${header}.${body}.${sig}`;
}

function verifyJwt(token: string): JwtPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expectedSig = b64Url(crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest());
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as JwtPayload;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function getUserWithRoleByEmail(email: string): UserRow | undefined {
  return db
    .prepare(
      `SELECT u.*, r.name AS role_name, r.permissions AS role_permissions
       FROM users u JOIN roles r ON u.role_id = r.id
       WHERE LOWER(u.email) = LOWER(?)`,
    )
    .get(email.trim()) as UserRow | undefined;
}

function getUserWithRoleById(id: string): UserRow | undefined {
  return db
    .prepare(
      `SELECT u.*, r.name AS role_name, r.permissions AS role_permissions
       FROM users u JOIN roles r ON u.role_id = r.id
       WHERE u.id = ?`,
    )
    .get(id) as UserRow | undefined;
}

function sanitizeUser(user: UserRow) {
  return {
    id: user.id,
    full_name: user.full_name,
    email: user.email,
    phone_number: user.phone_number,
    medical_license_id: user.medical_license_id,
    clinic_name: user.clinic_name,
    role: user.role_name || 'clinician',
    permissions: JSON.parse(user.role_permissions || '[]') as string[],
    is_verified: Boolean(user.is_verified),
    has_pin: Boolean(user.pin_hash),
    biometric_enabled: Boolean(user.biometric_enabled),
    last_login_at: user.last_login_at,
  };
}

function recordAudit(params: {
  action: string;
  resource_type: string;
  status?: 'SUCCESS' | 'FAILURE';
  user?: UserRow | null;
  actor_email?: string | null;
  resource_id?: string | null;
  ip_address?: string;
  details?: Record<string, unknown>;
}) {
  db.prepare(
    `INSERT INTO audit_logs (id, user_id, actor_email, actor_role, action, resource_type, resource_id, status, ip_address, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    crypto.randomUUID(),
    params.user ? params.user.id : null,
    params.actor_email || (params.user ? params.user.email : null),
    params.user ? params.user.role_name || 'clinician' : null,
    params.action,
    params.resource_type,
    params.resource_id || null,
    params.status || 'SUCCESS',
    params.ip_address || '127.0.0.1',
    JSON.stringify(params.details || {}),
    new Date().toISOString(),
  );
}

function dispatchOtp(user: UserRow, channel: 'email' | 'sms', purpose: 'account_activation' | 'password_reset'): OtpRow {
  const now = Date.now();
  db.prepare(
    `UPDATE otp_verifications SET consumed_at = ? WHERE user_id = ? AND purpose = ? AND consumed_at IS NULL`,
  ).run(now, user.id, purpose);

  const code = String(crypto.randomInt(100000, 1000000));
  const row: OtpRow = {
    id: crypto.randomUUID(),
    user_id: user.id,
    channel,
    destination: channel === 'email' ? user.email : (user.phone_number || user.email),
    purpose,
    code_hash: hashOtp(code),
    preview_code: code,
    attempts: 0,
    max_attempts: 5,
    expires_at: now + 10 * 60_000,
    consumed_at: null,
    created_at: new Date(now).toISOString(),
  };

  db.prepare(
    `INSERT INTO otp_verifications (id, user_id, channel, destination, purpose, code_hash, preview_code, attempts, max_attempts, expires_at, consumed_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
  ).run(
    row.id,
    row.user_id,
    row.channel,
    row.destination,
    row.purpose,
    row.code_hash,
    row.preview_code,
    row.attempts,
    row.max_attempts,
    row.expires_at,
    row.created_at,
  );
  return row;
}

function blacklistSessionTokens(session: SessionRow, reason: string) {
  const nowIso = new Date().toISOString();
  db.prepare(`UPDATE user_sessions SET is_revoked = 1, revoked_reason = ? WHERE id = ?`).run(reason, session.id);
  const insertBl = db.prepare(
    `INSERT OR IGNORE INTO token_blacklist (id, jti, token_type, user_id, reason, revoked_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  insertBl.run(crypto.randomUUID(), session.access_jti, 'access', session.user_id, reason, nowIso, session.expires_at);
  insertBl.run(crypto.randomUUID(), session.refresh_jti, 'refresh', session.user_id, reason, nowIso, session.expires_at);
}

function revokeAllUserSessions(userId: string, reason: string): number {
  const active = db
    .prepare(`SELECT * FROM user_sessions WHERE user_id = ? AND is_revoked = 0`)
    .all(userId) as unknown as SessionRow[];
  for (const sess of active) {
    blacklistSessionTokens(sess, reason);
  }
  return active.length;
}

interface AuthedRequest extends Request {
  authPayload?: JwtPayload;
  authUser?: UserRow;
  authSession?: SessionRow;
}

function requireActiveSession(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing bearer token.', code: 'UNAUTHORIZED' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyJwt(token);
  if (!payload || payload.type !== 'access') {
    res.status(401).json({ error: 'Invalid or expired access token.', code: 'SESSION_EXPIRED' });
    return;
  }

  const blacklisted = db.prepare(`SELECT 1 FROM token_blacklist WHERE jti = ?`).get(payload.jti);
  if (blacklisted) {
    res.status(401).json({ error: 'Session token has been revoked.', code: 'SESSION_REVOKED' });
    return;
  }

  const session = db.prepare(`SELECT * FROM user_sessions WHERE id = ?`).get(payload.sid) as SessionRow | undefined;
  const user = getUserWithRoleById(payload.sub);
  if (!session || !user || session.is_revoked === 1 || user.is_active === 0) {
    res.status(401).json({ error: 'Session has been revoked.', code: 'SESSION_REVOKED' });
    return;
  }

  const now = Date.now();
  if (now - session.last_activity_at > INACTIVITY_TIMEOUT_SECONDS * 1000 || now > session.expires_at) {
    blacklistSessionTokens(session, 'inactivity_timeout');
    recordAudit({
      action: 'SESSION_EXPIRED',
      resource_type: 'session',
      resource_id: session.id,
      user,
      ip_address: req.ip,
      details: { reason: 'inactivity_timeout' },
    });
    res.status(401).json({ error: 'Session expired due to inactivity.', code: 'SESSION_EXPIRED' });
    return;
  }

  db.prepare(`UPDATE user_sessions SET last_activity_at = ? WHERE id = ?`).run(now, session.id);
  req.authPayload = payload;
  req.authUser = user;
  req.authSession = session;
  next();
}

function requireRole(...allowed: RoleName[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const role = req.authUser?.role_name;
    if (!role || !allowed.includes(role)) {
      res.status(403).json({ error: 'Insufficient role permissions.', code: 'FORBIDDEN' });
      return;
    }
    next();
  };
}

function collectDeliverableTree(relDir: string): Array<{ path: string; size: number }> {
  const results: Array<{ path: string; size: number }> = [];
  const absDir = path.resolve(ROOT_DIR, relDir);
  if (!absDir.startsWith(ROOT_DIR + path.sep) || !fs.existsSync(absDir)) return results;

  const entries = fs.readdirSync(absDir, { withFileTypes: true });
  for (const entry of entries) {
    if ((entry.name.startsWith('.') && entry.name !== '.env.example') || entry.name === '__pycache__') continue;
    const childRel = path.posix.join(relDir, entry.name);
    const childAbs = path.resolve(ROOT_DIR, childRel);
    if (!childAbs.startsWith(absDir + path.sep)) continue;
    if (entry.isDirectory()) {
      results.push(...collectDeliverableTree(childRel));
    } else if (entry.isFile()) {
      results.push({ path: childRel, size: fs.statSync(childAbs).size });
    }
  }
  return results;
}

function isAllowedDeliverablePath(relPath: string): string | null {
  if ((DELIVERABLE_SINGLE_FILES as readonly string[]).includes(relPath)) {
    const abs = path.resolve(ROOT_DIR, relPath);
    return fs.existsSync(abs) ? abs : null;
  }
  for (const root of DELIVERABLE_ROOTS) {
    if (relPath.startsWith(`${root}/`)) {
      const baseDir = path.resolve(ROOT_DIR, root);
      const resolved = path.resolve(ROOT_DIR, relPath);
      if (resolved.startsWith(baseDir + path.sep) && fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
        return resolved;
      }
    }
  }
  return null;
}

function createTarBuffer(files: Array<{ archivePath: string; data: Buffer }>): Buffer {
  const chunks: Buffer[] = [];
  for (const file of files) {
    const header = Buffer.alloc(512, 0);
    const nameBytes = Buffer.from(file.archivePath.slice(0, 99), 'utf8');
    nameBytes.copy(header, 0);
    header.write('0000644\0', 100, 8, 'ascii');
    header.write('0000000\0', 108, 8, 'ascii');
    header.write('0000000\0', 116, 8, 'ascii');
    header.write(`${file.data.length.toString(8).padStart(11, '0')}\0`, 124, 12, 'ascii');
    const mtime = Math.floor(Date.now() / 1000).toString(8).padStart(11, '0');
    header.write(`${mtime}\0`, 136, 12, 'ascii');
    header.write('        ', 148, 8, 'ascii');
    header.write('0', 156, 1, 'ascii');
    header.write('ustar\0', 257, 6, 'ascii');
    header.write('00', 263, 2, 'ascii');

    let checksum = 0;
    for (let i = 0; i < 512; i++) checksum += header[i];
    header.write(`${checksum.toString(8).padStart(6, '0')}\0 `, 148, 8, 'ascii');

    chunks.push(header, file.data);
    const remainder = file.data.length % 512;
    if (remainder !== 0) {
      chunks.push(Buffer.alloc(512 - remainder, 0));
    }
  }
  chunks.push(Buffer.alloc(1024, 0));
  return Buffer.concat(chunks);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/v1/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'retinacare-api',
      storage: 'sqlite',
      inactivity_timeout_seconds: INACTIVITY_TIMEOUT_SECONDS,
    });
  });

  // CC-01: Register clinician
  app.post('/api/v1/auth/register', (req, res) => {
    const body = req.body || {};
    const fullName = String(body.full_name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = String(body.phone_number || '').trim() || null;
    const licenseId = String(body.medical_license_id || '').trim().toUpperCase();
    const clinicName = String(body.clinic_name || 'RetinaCare Screening Clinic').trim();
    const password = String(body.password || '');
    const roleRaw = String(body.role || 'clinician').trim().toLowerCase();
    const roleName: RoleName = roleRaw === 'ophthalmologist' ? 'ophthalmologist' : 'clinician';
    let channel: 'email' | 'sms' = body.otp_channel === 'sms' ? 'sms' : 'email';

    if (!fullName || !email.includes('@') || !licenseId || password.length < 8) {
      res.status(400).json({ error: 'Full name, valid email, medical license ID, and 8+ character password are required.' });
      return;
    }
    if (getUserWithRoleByEmail(email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    if (db.prepare(`SELECT 1 FROM users WHERE medical_license_id = ?`).get(licenseId)) {
      res.status(409).json({ error: 'This medical license ID is already registered.' });
      return;
    }
    if (phone && db.prepare(`SELECT 1 FROM users WHERE phone_number = ?`).get(phone)) {
      res.status(409).json({ error: 'This phone number is already registered.' });
      return;
    }
    if (channel === 'sms' && !phone) channel = 'email';

    const roleRow = db.prepare(`SELECT * FROM roles WHERE name = ?`).get(roleName) as RoleRow | undefined;
    if (!roleRow) {
      res.status(400).json({ error: 'Role configuration missing.' });
      return;
    }

    const userId = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    db.prepare(
      `INSERT INTO users (id, full_name, email, phone_number, medical_license_id, clinic_name, password_hash, role_id, is_verified, is_active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?)`,
    ).run(userId, fullName, email, phone, licenseId, clinicName, hashSecret(password), roleRow.id, nowIso);

    const user = getUserWithRoleById(userId)!;
    const otp = dispatchOtp(user, channel, 'account_activation');
    recordAudit({
      action: 'AUTH_REGISTER',
      resource_type: 'user',
      resource_id: user.id,
      user,
      ip_address: req.ip,
      details: { role: roleName, otp_channel: channel },
    });

    res.status(201).json({
      message: 'Registration successful. Verify your OTP to activate your account.',
      user: sanitizeUser(user),
      otp: {
        channel: otp.channel,
        destination: otp.destination,
        expires_at: new Date(otp.expires_at).toISOString(),
        preview_code: otp.preview_code,
      },
    });
  });

  // CC-52: Verify OTP
  app.post('/api/v1/auth/verify-otp', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();
    const user = getUserWithRoleByEmail(email);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }

    const record = db
      .prepare(
        `SELECT * FROM otp_verifications
         WHERE user_id = ? AND purpose = 'account_activation' AND consumed_at IS NULL
         ORDER BY created_at DESC LIMIT 1`,
      )
      .get(user.id) as OtpRow | undefined;

    if (!record) {
      res.status(400).json({ error: 'No active verification code found. Request a new OTP.' });
      return;
    }
    if (Date.now() > record.expires_at) {
      res.status(400).json({ error: 'Verification code has expired. Request a new OTP.' });
      return;
    }
    if (record.attempts >= record.max_attempts) {
      res.status(400).json({ error: 'Maximum verification attempts exceeded. Request a new OTP.' });
      return;
    }

    db.prepare(`UPDATE otp_verifications SET attempts = attempts + 1 WHERE id = ?`).run(record.id);
    if (record.code_hash !== hashOtp(code)) {
      recordAudit({
        action: 'AUTH_OTP_VERIFY',
        resource_type: 'user',
        resource_id: user.id,
        status: 'FAILURE',
        user,
        ip_address: req.ip,
        details: { reason: 'invalid_code' },
      });
      res.status(400).json({ error: 'Invalid 6-digit verification code.' });
      return;
    }

    db.prepare(`UPDATE otp_verifications SET consumed_at = ? WHERE id = ?`).run(Date.now(), record.id);
    db.prepare(`UPDATE users SET is_verified = 1 WHERE id = ?`).run(user.id);
    const updatedUser = getUserWithRoleById(user.id)!;

    recordAudit({
      action: 'AUTH_OTP_VERIFY',
      resource_type: 'user',
      resource_id: user.id,
      user: updatedUser,
      ip_address: req.ip,
      details: { purpose: 'account_activation' },
    });
    res.json({ message: 'Account activated successfully. You may now sign in.', user: sanitizeUser(updatedUser) });
  });

  // CC-52: Resend OTP
  app.post('/api/v1/auth/resend-otp', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const channel: 'email' | 'sms' = req.body?.channel === 'sms' ? 'sms' : 'email';
    const purpose: 'account_activation' | 'password_reset' =
      req.body?.purpose === 'password_reset' ? 'password_reset' : 'account_activation';

    const user = getUserWithRoleByEmail(email);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (channel === 'sms' && !user.phone_number) {
      res.status(400).json({ error: 'Phone number is required for SMS OTP delivery.' });
      return;
    }

    const otp = dispatchOtp(user, channel, purpose);
    recordAudit({
      action: 'AUTH_OTP_RESEND',
      resource_type: 'user',
      resource_id: user.id,
      user,
      ip_address: req.ip,
      details: { channel, purpose },
    });

    res.json({
      message: 'Verification code dispatched.',
      otp: {
        channel: otp.channel,
        destination: otp.destination,
        expires_at: new Date(otp.expires_at).toISOString(),
        preview_code: otp.preview_code,
      },
    });
  });

  // CC-02: Login
  app.post('/api/v1/auth/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const deviceName = String(req.body?.device_name || 'RetinaCare Mobile Client').trim();
    const deviceOs = String(req.body?.device_os || 'Flutter iOS/Android').trim();

    const user = getUserWithRoleByEmail(email);
    if (!user || !verifySecret(password, user.password_hash)) {
      recordAudit({
        action: 'AUTH_LOGIN',
        resource_type: 'user',
        status: 'FAILURE',
        actor_email: email,
        ip_address: req.ip,
        details: { reason: 'invalid_credentials' },
      });
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (!user.is_verified) {
      res.status(403).json({
        error: 'Account is not verified. Complete OTP verification first.',
        code: 'ACCOUNT_UNVERIFIED',
        email: user.email,
      });
      return;
    }

    const sid = crypto.randomUUID();
    const accessJti = crypto.randomUUID();
    const refreshJti = crypto.randomUUID();
    const now = Date.now();
    const expiresAt = now + 7 * 24 * 3600_000;
    const nowIso = new Date(now).toISOString();

    db.prepare(
      `INSERT INTO user_sessions (id, user_id, access_jti, refresh_jti, device_name, device_os, ip_address, is_revoked, last_activity_at, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
    ).run(sid, user.id, accessJti, refreshJti, deviceName, deviceOs, req.ip || '127.0.0.1', now, expiresAt, nowIso);

    db.prepare(`UPDATE users SET last_login_at = ? WHERE id = ?`).run(nowIso, user.id);
    const updatedUser = getUserWithRoleById(user.id)!;

    const role = (updatedUser.role_name || 'clinician') as RoleName;
    const accessToken = signJwt({ sub: user.id, role, sid, jti: accessJti, type: 'access' }, 15 * 60);
    const refreshToken = signJwt({ sub: user.id, role, sid, jti: refreshJti, type: 'refresh' }, 7 * 24 * 3600);

    recordAudit({
      action: 'AUTH_LOGIN',
      resource_type: 'session',
      resource_id: sid,
      user: updatedUser,
      ip_address: req.ip,
      details: { device: deviceName },
    });

    res.json({
      access_token: accessToken,
      refresh_token: refreshToken,
      session_id: sid,
      inactivity_timeout_seconds: INACTIVITY_TIMEOUT_SECONDS,
      user: sanitizeUser(updatedUser),
    });
  });

  // Refresh token
  app.post('/api/v1/auth/refresh', (req, res) => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing refresh token.' });
      return;
    }
    const payload = verifyJwt(authHeader.slice(7).trim());
    if (!payload || payload.type !== 'refresh') {
      res.status(401).json({ error: 'Invalid refresh token.', code: 'SESSION_REVOKED' });
      return;
    }
    if (db.prepare(`SELECT 1 FROM token_blacklist WHERE jti = ?`).get(payload.jti)) {
      res.status(401).json({ error: 'Refresh token revoked.', code: 'SESSION_REVOKED' });
      return;
    }
    const session = db.prepare(`SELECT * FROM user_sessions WHERE id = ? AND is_revoked = 0`).get(payload.sid) as SessionRow | undefined;
    const user = getUserWithRoleById(payload.sub);
    if (!session || !user) {
      res.status(401).json({ error: 'Session is no longer active.', code: 'SESSION_REVOKED' });
      return;
    }
    const newAccessJti = crypto.randomUUID();
    db.prepare(`UPDATE user_sessions SET access_jti = ?, last_activity_at = ? WHERE id = ?`).run(
      newAccessJti,
      Date.now(),
      session.id,
    );
    const role = (user.role_name || 'clinician') as RoleName;
    const newAccess = signJwt({ sub: user.id, role, sid: session.id, jti: newAccessJti, type: 'access' }, 15 * 60);
    res.json({ access_token: newAccess, user: sanitizeUser(user) });
  });

  // CC-03: Security Setup (PIN + Biometrics)
  app.post('/api/v1/auth/security-setup', requireActiveSession, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const pin = String(req.body?.pin || '').trim();
    const biometricEnabled = req.body?.biometric_enabled ? 1 : 0;

    if (pin) {
      if (!/^\d{4}$/.test(pin)) {
        res.status(400).json({ error: 'Security PIN must be exactly 4 digits.' });
        return;
      }
      db.prepare(`UPDATE users SET pin_hash = ?, biometric_enabled = ? WHERE id = ?`).run(
        hashSecret(pin),
        biometricEnabled,
        user.id,
      );
    } else {
      db.prepare(`UPDATE users SET biometric_enabled = ? WHERE id = ?`).run(biometricEnabled, user.id);
    }

    const updated = getUserWithRoleById(user.id)!;
    recordAudit({
      action: 'AUTH_SECURITY_SETUP',
      resource_type: 'user',
      resource_id: user.id,
      user: updated,
      ip_address: req.ip,
      details: { biometric_enabled: Boolean(biometricEnabled), pin_updated: Boolean(pin) },
    });
    res.json({ message: 'Security preferences updated.', user: sanitizeUser(updated) });
  });

  // CC-03: Verify PIN
  app.post('/api/v1/auth/verify-pin', requireActiveSession, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const pin = String(req.body?.pin || '').trim();
    if (!user.pin_hash) {
      res.status(400).json({ error: 'PIN lock is not configured for this account.' });
      return;
    }
    if (!verifySecret(pin, user.pin_hash)) {
      recordAudit({
        action: 'AUTH_PIN_UNLOCK',
        resource_type: 'user',
        resource_id: user.id,
        status: 'FAILURE',
        user,
        ip_address: req.ip,
      });
      res.status(401).json({ error: 'Incorrect 4-digit PIN.' });
      return;
    }
    recordAudit({
      action: 'AUTH_PIN_UNLOCK',
      resource_type: 'user',
      resource_id: user.id,
      user,
      ip_address: req.ip,
    });
    res.json({ verified: true });
  });

  // CC-03: Biometric unlock audit verification
  app.post('/api/v1/auth/verify-biometric', requireActiveSession, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    if (!user.biometric_enabled) {
      res.status(400).json({ error: 'Biometric unlock is not enabled.' });
      return;
    }
    recordAudit({
      action: 'AUTH_BIOMETRIC_UNLOCK',
      resource_type: 'user',
      resource_id: user.id,
      user,
      ip_address: req.ip,
    });
    res.json({ verified: true });
  });

  // CC-51: Change password
  app.post('/api/v1/auth/change-password', requireActiveSession, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const currentPassword = String(req.body?.current_password || '');
    const newPassword = String(req.body?.new_password || '');
    if (!verifySecret(currentPassword, user.password_hash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      return;
    }
    if (currentPassword === newPassword) {
      res.status(400).json({ error: 'New password must differ from current password.' });
      return;
    }
    db.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).run(hashSecret(newPassword), user.id);
    recordAudit({
      action: 'AUTH_PASSWORD_CHANGE',
      resource_type: 'user',
      resource_id: user.id,
      user,
      ip_address: req.ip,
    });
    res.json({ message: 'Password changed successfully.' });
  });

  // CC-51: Forgot password
  app.post('/api/v1/auth/forgot-password', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const channel: 'email' | 'sms' = req.body?.channel === 'sms' ? 'sms' : 'email';
    const user = getUserWithRoleByEmail(email);
    if (!user) {
      res.status(404).json({ error: 'No clinician account found for that email.' });
      return;
    }
    if (channel === 'sms' && !user.phone_number) {
      res.status(400).json({ error: 'No phone number registered on this account for SMS.' });
      return;
    }
    const otp = dispatchOtp(user, channel, 'password_reset');
    recordAudit({
      action: 'AUTH_FORGOT_PASSWORD',
      resource_type: 'user',
      resource_id: user.id,
      user,
      ip_address: req.ip,
      details: { channel },
    });
    res.json({
      message: 'Password reset code sent.',
      otp: {
        channel: otp.channel,
        destination: otp.destination,
        expires_at: new Date(otp.expires_at).toISOString(),
        preview_code: otp.preview_code,
      },
    });
  });

  // CC-51: Reset password
  app.post('/api/v1/auth/reset-password', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();
    const newPassword = String(req.body?.new_password || '');
    const user = getUserWithRoleByEmail(email);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const record = db
      .prepare(
        `SELECT * FROM otp_verifications
         WHERE user_id = ? AND purpose = 'password_reset' AND consumed_at IS NULL
         ORDER BY created_at DESC LIMIT 1`,
      )
      .get(user.id) as OtpRow | undefined;

    if (!record || Date.now() > record.expires_at || record.attempts >= record.max_attempts) {
      res.status(400).json({ error: 'Verification code is missing or expired.' });
      return;
    }
    db.prepare(`UPDATE otp_verifications SET attempts = attempts + 1 WHERE id = ?`).run(record.id);
    if (record.code_hash !== hashOtp(code)) {
      res.status(400).json({ error: 'Invalid 6-digit reset OTP.' });
      return;
    }
    db.prepare(`UPDATE otp_verifications SET consumed_at = ? WHERE id = ?`).run(Date.now(), record.id);
    db.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).run(hashSecret(newPassword), user.id);
    revokeAllUserSessions(user.id, 'password_reset');

    recordAudit({
      action: 'AUTH_PASSWORD_RESET',
      resource_type: 'user',
      resource_id: user.id,
      user,
      ip_address: req.ip,
    });
    res.json({ message: 'Password reset complete. Sign in with your new password.' });
  });

  // CC-51: Logout current device
  app.post('/api/v1/auth/logout', requireActiveSession, (req: AuthedRequest, res) => {
    const session = req.authSession!;
    const user = req.authUser!;
    blacklistSessionTokens(session, 'user_logout');
    recordAudit({
      action: 'AUTH_LOGOUT',
      resource_type: 'session',
      resource_id: session.id,
      user,
      ip_address: req.ip,
    });
    res.json({ message: 'Logged out cleanly.' });
  });

  // CC-55: Logout from all devices
  app.post('/api/v1/auth/logout-all', requireActiveSession, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const revokedCount = revokeAllUserSessions(user.id, 'remote_logout_all');
    recordAudit({
      action: 'AUTH_LOGOUT_ALL',
      resource_type: 'session',
      user,
      ip_address: req.ip,
      details: { revoked_sessions: revokedCount },
    });
    res.json({ message: 'Logged out from all devices.', revoked_sessions: revokedCount });
  });

  // CC-55: List sessions
  app.get('/api/v1/sessions', requireActiveSession, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const currentSid = req.authSession!.id;
    const rows = db
      .prepare(`SELECT * FROM user_sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`)
      .all(user.id) as unknown as SessionRow[];
    res.json({
      sessions: rows.map((s) => ({
        id: s.id,
        device_name: s.device_name,
        device_os: s.device_os,
        ip_address: s.ip_address,
        is_revoked: Boolean(s.is_revoked),
        revoked_reason: s.revoked_reason,
        is_current: s.id === currentSid,
        last_activity_at: new Date(s.last_activity_at).toISOString(),
        expires_at: new Date(s.expires_at).toISOString(),
        created_at: s.created_at,
      })),
      inactivity_timeout_seconds: INACTIVITY_TIMEOUT_SECONDS,
    });
  });

  // CC-55: Server-side inactivity expiry trigger for verifying timeout enforcement
  app.post('/api/v1/sessions/expire-inactive', requireActiveSession, (req: AuthedRequest, res) => {
    const session = req.authSession!;
    const user = req.authUser!;
    blacklistSessionTokens(session, 'inactivity_timeout');
    recordAudit({
      action: 'SESSION_EXPIRED',
      resource_type: 'session',
      resource_id: session.id,
      user,
      ip_address: req.ip,
      details: { reason: 'inactivity_timeout' },
    });
    res.json({ message: 'Session expired due to inactivity.', code: 'SESSION_EXPIRED' });
  });

  // CC-05: List patients
  app.get('/api/v1/patients', requireActiveSession, requireRole('clinician', 'ophthalmologist', 'admin'), (req: AuthedRequest, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const diabetesType = String(req.query.diabetes_type || 'All').trim();

    let sql = `SELECT * FROM patients WHERE 1=1`;
    const params: string[] = [];
    if (diabetesType && diabetesType !== 'All') {
      sql += ` AND diabetes_type = ?`;
      params.push(diabetesType);
    }
    if (q) {
      sql += ` AND (LOWER(full_name) LIKE ? OR LOWER(patient_code) LIKE ?)`;
      params.push(`%${q}%`, `%${q}%`);
    }
    sql += ` ORDER BY updated_at DESC`;

    const rows = db.prepare(sql).all(...params) as unknown as PatientRow[];
    res.json({ patients: rows });
  });

  // CC-04: Create patient
  app.post('/api/v1/patients', requireActiveSession, requireRole('clinician', 'ophthalmologist', 'admin'), (req: AuthedRequest, res) => {
    const body = req.body || {};
    const code = String(body.patient_code || '').trim().toUpperCase();
    const fullName = String(body.full_name || '').trim();
    const age = Number(body.age);
    const sex = String(body.sex || '').trim();
    const diabetesType = String(body.diabetes_type || '').trim();
    const duration = Number(body.diabetes_duration_years);

    if (!code || !fullName || !Number.isFinite(age) || age < 1 || age > 125) {
      res.status(400).json({ error: 'Valid Patient ID, full name, and age (1-125) are required.' });
      return;
    }
    if (!['Male', 'Female', 'Other'].includes(sex)) {
      res.status(400).json({ error: 'Sex must be Male, Female, or Other.' });
      return;
    }
    if (!['Type 1', 'Type 2', 'Gestational', 'Prediabetes'].includes(diabetesType)) {
      res.status(400).json({ error: 'Invalid diabetes history type.' });
      return;
    }
    if (!Number.isFinite(duration) || duration < 0 || duration > 100) {
      res.status(400).json({ error: 'Diabetes duration must be between 0 and 100 years.' });
      return;
    }
    if (db.prepare(`SELECT 1 FROM patients WHERE patient_code = ?`).get(code)) {
      res.status(409).json({ error: 'A patient with this Patient ID already exists.' });
      return;
    }

    const id = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const hba1cRaw = body.hba1c_percentage;
    const hba1c = hba1cRaw !== undefined && hba1cRaw !== null && String(hba1cRaw).trim() !== '' ? Number(hba1cRaw) : null;
    const phone = String(body.phone_number || '').trim() || null;
    const regimen = String(body.treatment_regimen || '').trim() || null;
    const notes = String(body.clinical_notes || '').trim() || null;

    db.prepare(
      `INSERT INTO patients (id, patient_code, full_name, age, sex, phone_number, diabetes_type, diabetes_duration_years, hba1c_percentage, treatment_regimen, clinical_notes, created_by, updated_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      code,
      fullName,
      Math.round(age),
      sex,
      phone,
      diabetesType,
      duration,
      hba1c,
      regimen,
      notes,
      req.authUser!.id,
      req.authUser!.id,
      nowIso,
      nowIso,
    );

    const created = db.prepare(`SELECT * FROM patients WHERE id = ?`).get(id) as unknown as PatientRow;
    recordAudit({
      action: 'PATIENT_CREATE',
      resource_type: 'patient',
      resource_id: id,
      user: req.authUser!,
      ip_address: req.ip,
      details: { patient_code: code },
    });
    res.status(201).json({ patient: created });
  });

  // CC-05: View patient
  app.get('/api/v1/patients/:id', requireActiveSession, requireRole('clinician', 'ophthalmologist', 'admin'), (req: AuthedRequest, res) => {
    const patient = db.prepare(`SELECT * FROM patients WHERE id = ?`).get(String(req.params.id)) as unknown as PatientRow | undefined;
    if (!patient) {
      res.status(404).json({ error: 'Patient record not found.' });
      return;
    }
    recordAudit({
      action: 'PATIENT_VIEW',
      resource_type: 'patient',
      resource_id: patient.id,
      user: req.authUser!,
      ip_address: req.ip,
      details: { patient_code: patient.patient_code },
    });
    res.json({ patient });
  });

  // CC-05: Update patient
  app.put('/api/v1/patients/:id', requireActiveSession, requireRole('clinician', 'ophthalmologist', 'admin'), (req: AuthedRequest, res) => {
    const patient = db.prepare(`SELECT * FROM patients WHERE id = ?`).get(String(req.params.id)) as unknown as PatientRow | undefined;
    if (!patient) {
      res.status(404).json({ error: 'Patient record not found.' });
      return;
    }
    const body = req.body || {};
    const fullName = body.full_name && String(body.full_name).trim() ? String(body.full_name).trim() : patient.full_name;
    let age = patient.age;
    if (body.age !== undefined) {
      const parsedAge = Number(body.age);
      if (!Number.isFinite(parsedAge) || parsedAge < 1 || parsedAge > 125) {
        res.status(400).json({ error: 'Age must be between 1 and 125.' });
        return;
      }
      age = Math.round(parsedAge);
    }
    const sex = body.sex && ['Male', 'Female', 'Other'].includes(String(body.sex)) ? String(body.sex) : patient.sex;
    const diabetesType =
      body.diabetes_type && ['Type 1', 'Type 2', 'Gestational', 'Prediabetes'].includes(String(body.diabetes_type))
        ? String(body.diabetes_type)
        : patient.diabetes_type;

    let duration = patient.diabetes_duration_years;
    if (body.diabetes_duration_years !== undefined) {
      const parsedDur = Number(body.diabetes_duration_years);
      if (!Number.isFinite(parsedDur) || parsedDur < 0 || parsedDur > 100) {
        res.status(400).json({ error: 'Diabetes duration must be between 0 and 100 years.' });
        return;
      }
      duration = parsedDur;
    }

    const hba1c =
      body.hba1c_percentage !== undefined
        ? body.hba1c_percentage !== null && String(body.hba1c_percentage).trim() !== ''
          ? Number(body.hba1c_percentage)
          : null
        : patient.hba1c_percentage;
    const phone = body.phone_number !== undefined ? String(body.phone_number || '').trim() || null : patient.phone_number;
    const regimen = body.treatment_regimen !== undefined ? String(body.treatment_regimen || '').trim() || null : patient.treatment_regimen;
    const notes = body.clinical_notes !== undefined ? String(body.clinical_notes || '').trim() || null : patient.clinical_notes;
    const nowIso = new Date().toISOString();

    db.prepare(
      `UPDATE patients
       SET full_name = ?, age = ?, sex = ?, phone_number = ?, diabetes_type = ?, diabetes_duration_years = ?, hba1c_percentage = ?, treatment_regimen = ?, clinical_notes = ?, updated_by = ?, updated_at = ?
       WHERE id = ?`,
    ).run(fullName, age, sex, phone, diabetesType, duration, hba1c, regimen, notes, req.authUser!.id, nowIso, patient.id);

    const updated = db.prepare(`SELECT * FROM patients WHERE id = ?`).get(patient.id) as unknown as PatientRow;
    recordAudit({
      action: 'PATIENT_UPDATE',
      resource_type: 'patient',
      resource_id: patient.id,
      user: req.authUser!,
      ip_address: req.ip,
      details: { patient_code: patient.patient_code },
    });
    res.json({ patient: updated });
  });

  // Authenticated audit logs
  app.get('/api/v1/audit-logs', requireActiveSession, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const rows = (
      user.role_name === 'admin'
        ? db.prepare(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 60`).all()
        : db.prepare(`SELECT * FROM audit_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 60`).all(user.id)
    ) as unknown as AuditLogRow[];

    res.json({
      audit_logs: rows.map((r) => ({
        ...r,
        details: JSON.parse(r.details || '{}'),
      })),
    });
  });

  // Mockable OTP provider dispatch log (for Email/SMS verification when SMTP/Twilio isn't attached)
  app.get('/api/v1/otp-dispatch-log', (_req, res) => {
    const rows = db
      .prepare(
        `SELECT id, channel, destination, purpose, preview_code, consumed_at, expires_at, created_at
         FROM otp_verifications
         ORDER BY created_at DESC LIMIT 8`,
      )
      .all() as unknown as OtpRow[];

    res.json({
      otp_inbox: rows.map((o) => ({
        id: o.id,
        channel: o.channel,
        destination: o.destination,
        purpose: o.purpose,
        code: o.preview_code || '------',
        consumed: o.consumed_at !== null,
        expires_at: new Date(o.expires_at).toISOString(),
        created_at: o.created_at,
      })),
    });
  });

  // Deliverables file browser (strictly confined to deliverable directories)
  app.get('/api/v1/deliverables/tree', (_req, res) => {
    const files: Array<{ path: string; size: number; group: string }> = [];
    for (const single of DELIVERABLE_SINGLE_FILES) {
      const abs = path.resolve(ROOT_DIR, single);
      if (fs.existsSync(abs)) {
        files.push({ path: single, size: fs.statSync(abs).size, group: 'Documentation' });
      }
    }
    for (const root of DELIVERABLE_ROOTS) {
      const group =
        root === 'database'
          ? 'PostgreSQL Schema'
          : root === 'backend_flask'
            ? 'Flask Backend'
            : root === 'mobile_flutter'
              ? 'Flutter Mobile (MVVM)'
              : 'API Docs & Postman';
      for (const f of collectDeliverableTree(root)) {
        files.push({ ...f, group });
      }
    }
    res.json({ files });
  });

  app.get('/api/v1/deliverables/file', (req, res) => {
    const relPath = String(req.query.path || '');
    const resolved = isAllowedDeliverablePath(relPath);
    if (!resolved) {
      res.status(404).json({ error: 'Deliverable file not found.' });
      return;
    }
    const content = fs.readFileSync(resolved, 'utf8');
    res.json({ path: relPath, content });
  });

  app.get('/api/v1/deliverables/bundle.tar.gz', (_req, res) => {
    const filesToPack: Array<{ archivePath: string; data: Buffer }> = [];
    for (const single of DELIVERABLE_SINGLE_FILES) {
      const resolved = isAllowedDeliverablePath(single);
      if (resolved) {
        filesToPack.push({ archivePath: `retinacare_fyp/${single}`, data: fs.readFileSync(resolved) });
      }
    }
    for (const root of DELIVERABLE_ROOTS) {
      for (const item of collectDeliverableTree(root)) {
        const resolved = isAllowedDeliverablePath(item.path);
        if (resolved) {
          filesToPack.push({ archivePath: `retinacare_fyp/${item.path}`, data: fs.readFileSync(resolved) });
        }
      }
    }
    const tar = createTarBuffer(filesToPack);
    const gz = zlib.gzipSync(tar);
    res.setHeader('Content-Type', 'application/gzip');
    res.setHeader('Content-Disposition', 'attachment; filename="retinacare_fyp_complete.tar.gz"');
    res.send(gz);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RetinaCare server listening on http://localhost:${PORT} (SQLite: ${DB_PATH})`);
  });
}

startServer();
