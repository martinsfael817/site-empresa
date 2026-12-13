import 'dotenv/config';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import crypto from 'crypto';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const isProduction = process.env.NODE_ENV === 'production';

const DEFAULT_ADMIN_EMAIL = 'samantasilva0085@gmail.com';
const SERVER_DATA_DIR = path.resolve(__dirname, '.server-data');
const AUTH_FILE_PATH = path.join(SERVER_DATA_DIR, 'admin-auth.json');
const STORE_FILE_PATH = path.join(SERVER_DATA_DIR, 'store.json');
const ORDERS_FILE_PATH = path.join(SERVER_DATA_DIR, 'orders.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

interface AdminAuthRecord {
  email: string;
  passwordHash: string;
  claimedAt: string;
  updatedAt?: string;
}

interface StoredPaymentSettings {
  pixKey: string;
  pixKeyType: 'cpf' | 'cnpj' | 'email' | 'phone' | 'random';
  pixMerchantName: string;
  pixMerchantCity: string;
  infinitePayHandle: string;
}

interface StoreRecord {
  products: unknown[] | null;
  paymentSettings: StoredPaymentSettings;
  updatedAt?: string;
}

interface CheckoutItemInput {
  description: string;
  priceCents: number;
  quantity: number;
}

interface OrderStatusRecord {
  orderNsu: string;
  paid: boolean;
  transactionNsu?: string;
  amountCents?: number;
  paidAt?: string;
}

type StoredOrderStatus =
  | 'aguardando_pagamento'
  | 'pago'
  | 'em_separacao'
  | 'enviado'
  | 'entregue'
  | 'cancelado';

interface StoredOrderItem {
  productId: string;
  name: string;
  sku: string;
  quantity: number;
  unitPrice: number;
}

interface StoredOrderAddress {
  cep: string;
  residenceNumber: string;
  streetName: string;
  neighborhood: string;
  referencePoint: string;
  cityState: string;
  uf?: string;
  region?: string;
  estimatedDelivery?: string;
}

interface StoredOrderRecord {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  address: StoredOrderAddress;
  paymentMethod: 'credit_card' | 'pix' | 'whatsapp_assisted';
  subtotalAmount: number;
  shippingFee: number;
  totalAmount: number;
  items: StoredOrderItem[];
  status: StoredOrderStatus;
  createdAt: string;
  updatedAt?: string;
  infinitePayUrl?: string;
}

interface AuthenticatedRequest extends Request {
  adminEmail?: string;
}

const DEFAULT_PAYMENT_SETTINGS: StoredPaymentSettings = {
  pixKey: '',
  pixKeyType: 'cpf',
  pixMerchantName: 'paraguai ate voce',
  pixMerchantCity: 'Foz do Iguacu',
  infinitePayHandle: '',
};

const orderStatuses = new Map<string, OrderStatusRecord>();
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function ensureServerDataDir(): void {
  if (!fs.existsSync(SERVER_DATA_DIR)) {
    fs.mkdirSync(SERVER_DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function getAuthorizedAdminEmail(): string {
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return envEmail || DEFAULT_ADMIN_EMAIL;
}

function getEnvAdminPassword(): string {
  return process.env.ADMIN_PASSWORD?.trim() || '';
}

function readAuthRecord(): AdminAuthRecord | null {
  try {
    if (!fs.existsSync(AUTH_FILE_PATH)) return null;
    const raw = fs.readFileSync(AUTH_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AdminAuthRecord>;
    if (
      typeof parsed.email === 'string' &&
      typeof parsed.passwordHash === 'string' &&
      parsed.passwordHash.includes(':')
    ) {
      return {
        email: parsed.email.toLowerCase(),
        passwordHash: parsed.passwordHash,
        claimedAt: typeof parsed.claimedAt === 'string' ? parsed.claimedAt : new Date().toISOString(),
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyScryptPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const expectedBuffer = Buffer.from(keyHex, 'hex');
    const derivedBuffer = crypto.scryptSync(password, salt, 64);
    if (expectedBuffer.length !== derivedBuffer.length) return false;
    return crypto.timingSafeEqual(expectedBuffer, derivedBuffer);
  } catch {
    return false;
  }
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function signAdminToken(email: string): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  const payload = Buffer.from(
    JSON.stringify({
      sub: email,
      role: 'admin',
      exp: expiresAt,
    }),
    'utf8'
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return {
    token: `${payload}.${signature}`,
    expiresAt,
  };
}

function verifyAdminToken(token: string): { email: string; expiresAt: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  if (!payload || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: unknown;
      role?: unknown;
      exp?: unknown;
    };
    if (
      parsed.role !== 'admin' ||
      typeof parsed.sub !== 'string' ||
      typeof parsed.exp !== 'number' ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    if (parsed.sub.toLowerCase() !== getAuthorizedAdminEmail()) {
      return null;
    }
    return { email: parsed.sub, expiresAt: parsed.exp };
  } catch {
    return null;
  }
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.get('Authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  if (!match || !match[1]) {
    res.status(401).json({ error: 'Acesso restrito. Faça login como proprietário.' });
    return;
  }

  const verified = verifyAdminToken(match[1].trim());
  if (!verified) {
    res.status(401).json({ error: 'Sessão administrativa expirada ou inválida. Entre novamente.' });
    return;
  }

  req.adminEmail = verified.email;
  next();
}

function readStore(): StoreRecord {
  try {
    if (!fs.existsSync(STORE_FILE_PATH)) {
      return { products: null, paymentSettings: { ...DEFAULT_PAYMENT_SETTINGS } };
    }
    const raw = fs.readFileSync(STORE_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreRecord>;
    const ps = (parsed.paymentSettings ?? {}) as Partial<StoredPaymentSettings>;
    const allowedTypes = new Set(['cpf', 'cnpj', 'email', 'phone', 'random']);
    const pixKeyType =
      typeof ps.pixKeyType === 'string' && allowedTypes.has(ps.pixKeyType)
        ? (ps.pixKeyType as StoredPaymentSettings['pixKeyType'])
        : 'cpf';

    return {
      products: Array.isArray(parsed.products) ? parsed.products : null,
      paymentSettings: {
        pixKey: typeof ps.pixKey === 'string' ? ps.pixKey : '',
        pixKeyType,
        pixMerchantName:
          typeof ps.pixMerchantName === 'string' && ps.pixMerchantName.trim()
            ? ps.pixMerchantName
            : DEFAULT_PAYMENT_SETTINGS.pixMerchantName,
        pixMerchantCity:
          typeof ps.pixMerchantCity === 'string' && ps.pixMerchantCity.trim()
            ? ps.pixMerchantCity
            : DEFAULT_PAYMENT_SETTINGS.pixMerchantCity,
        infinitePayHandle: typeof ps.infinitePayHandle === 'string' ? ps.infinitePayHandle : '',
      },
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : undefined,
    };
  } catch {
    return { products: null, paymentSettings: { ...DEFAULT_PAYMENT_SETTINGS } };
  }
}

function writeStore(nextStore: StoreRecord): void {
  ensureServerDataDir();
  const tempPath = `${STORE_FILE_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(nextStore, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tempPath, STORE_FILE_PATH);
}

function readOrders(): StoredOrderRecord[] {
  try {
    if (!fs.existsSync(ORDERS_FILE_PATH)) return [];
    const raw = fs.readFileSync(ORDERS_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredOrderRecord[]) : [];
  } catch {
    return [];
  }
}

function writeOrders(nextOrders: StoredOrderRecord[]): void {
  ensureServerDataDir();
  const tempPath = `${ORDERS_FILE_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(nextOrders, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tempPath, ORDERS_FILE_PATH);
}

function isSafeHttpUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 500);
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function normalizeHandle(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/^[@$]+/, '');
}

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(clientKey);
  if (!entry || now > entry.resetAt) {
    return true;
  }
  return entry.count < 10;
}

function recordFailedAttempt(clientKey: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(clientKey);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(clientKey, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return;
  }
  loginAttempts.set(clientKey, { count: entry.count + 1, resetAt: entry.resetAt });
}

function clearFailedAttempts(clientKey: string): void {
  loginAttempts.delete(clientKey);
}

async function createServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '6mb' }));

  app.use((req, res, next) => {
    if (
      req.path.startsWith('/.server-data') ||
      req.path.includes('/.env') ||
      req.path.includes('admin-auth.json') ||
      req.path.includes('orders.json')
    ) {
      res.status(403).json({ error: 'Acesso negado.' });
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      hasServerInfinitePayHandle: Boolean(normalizeHandle(process.env.INFINITEPAY_HANDLE)),
      hasServerInfinitePayApiKey: Boolean(process.env.INFINITEPAY_API_KEY),
    });
  });

  // Public storefront state (never returns credentials)
  app.get('/api/store/public', (_req, res) => {
    const store = readStore();
    res.json({
      products: store.products,
      paymentSettings: store.paymentSettings,
    });
  });

  // Admin auth status
  app.get('/api/admin/auth-status', (_req, res) => {
    const envPassword = getEnvAdminPassword();
    const record = readAuthRecord();
    res.json({
      isConfigured: Boolean(envPassword || record),
      hasEnvPassword: Boolean(envPassword),
    });
  });

  // One-time first-run claim when ADMIN_PASSWORD env is unset and no hash exists yet
  app.post('/api/admin/claim', (req, res) => {
    const envPassword = getEnvAdminPassword();
    if (envPassword) {
      res.status(403).json({
        error: 'A senha administrativa já está definida nas variáveis de ambiente do servidor.',
      });
      return;
    }

    const body = (req.body ?? {}) as { email?: unknown; password?: unknown };
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const authorizedEmail = getAuthorizedAdminEmail();

    if (email !== authorizedEmail) {
      res.status(403).json({
        error: 'E-mail não autorizado para cadastrar o acesso administrativo.',
      });
      return;
    }

    if (password.length < 8) {
      res.status(400).json({
        error: 'Escolha uma senha forte com pelo menos 8 caracteres.',
      });
      return;
    }

    try {
      ensureServerDataDir();
      const record: AdminAuthRecord = {
        email: authorizedEmail,
        passwordHash: hashPassword(password),
        claimedAt: new Date().toISOString(),
      };
      // Atomic exclusive create: fails with EEXIST if already claimed
      fs.writeFileSync(AUTH_FILE_PATH, JSON.stringify(record, null, 2), {
        encoding: 'utf8',
        mode: 0o600,
        flag: 'wx',
      });

      const session = signAdminToken(authorizedEmail);
      res.json({
        token: session.token,
        expiresAt: session.expiresAt,
        email: authorizedEmail,
      });
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code === 'EEXIST') {
        res.status(409).json({
          error: 'O acesso administrativo já foi reivindicado. Faça login com sua senha.',
        });
        return;
      }
      res.status(500).json({ error: 'Não foi possível salvar a credencial administrativa.' });
    }
  });

  app.post('/api/admin/login', (req, res) => {
    const clientKey = req.ip || 'unknown';
    if (!checkRateLimit(clientKey)) {
      res.status(429).json({
        error: 'Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente.',
      });
      return;
    }

    const body = (req.body ?? {}) as { email?: unknown; password?: unknown };
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const authorizedEmail = getAuthorizedAdminEmail();
    const envPassword = getEnvAdminPassword();
    const storedRecord = readAuthRecord();

    if (!envPassword && !storedRecord) {
      res.status(409).json({
        error: 'Nenhuma senha foi configurada ainda. Conclua o primeiro acesso para definir sua senha.',
        code: 'NEEDS_CLAIM',
      });
      return;
    }

    const emailMatches = email === authorizedEmail;
    let passwordMatches = false;

    if (envPassword) {
      passwordMatches = timingSafeCompareStrings(password, envPassword);
    } else if (storedRecord) {
      passwordMatches = verifyScryptPassword(password, storedRecord.passwordHash);
    }

    if (!emailMatches || !passwordMatches) {
      recordFailedAttempt(clientKey);
      res.status(401).json({
        error: 'E-mail ou senha incorretos. Acesso exclusivo do proprietário.',
      });
      return;
    }

    clearFailedAttempts(clientKey);
    const session = signAdminToken(authorizedEmail);
    res.json({
      token: session.token,
      expiresAt: session.expiresAt,
      email: authorizedEmail,
    });
  });

  app.get('/api/admin/session', requireAdmin, (req: AuthenticatedRequest, res) => {
    res.json({
      authenticated: true,
      email: req.adminEmail,
    });
  });

  app.post('/api/admin/change-password', requireAdmin, (req: AuthenticatedRequest, res) => {
    if (getEnvAdminPassword()) {
      res.status(400).json({
        error:
          'A senha está definida via variável de ambiente (ADMIN_PASSWORD) nos Segredos do servidor.',
      });
      return;
    }

    const body = (req.body ?? {}) as { currentPassword?: unknown; newPassword?: unknown };
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
    const storedRecord = readAuthRecord();

    if (!storedRecord || !verifyScryptPassword(currentPassword, storedRecord.passwordHash)) {
      res.status(401).json({ error: 'Senha atual incorreta.' });
      return;
    }

    if (newPassword.length < 8) {
      res.status(400).json({ error: 'A nova senha deve ter pelo menos 8 caracteres.' });
      return;
    }

    ensureServerDataDir();
    const updated: AdminAuthRecord = {
      ...storedRecord,
      passwordHash: hashPassword(newPassword),
      updatedAt: new Date().toISOString(),
    };
    const tempPath = `${AUTH_FILE_PATH}.${process.pid}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(updated, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tempPath, AUTH_FILE_PATH);

    res.json({ ok: true });
  });

  app.put('/api/admin/catalog', requireAdmin, (req, res) => {
    const body = (req.body ?? {}) as { products?: unknown };
    if (!Array.isArray(body.products)) {
      res.status(400).json({ error: 'Lista de produtos inválida.' });
      return;
    }

    const isSafeImageUrl = (raw: unknown): boolean => {
      if (typeof raw !== 'string' || !raw.trim()) return false;
      const trimmed = raw.trim();
      if (trimmed.startsWith('/')) return true;
      if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(trimmed)) return true;
      try {
        const parsed = new URL(trimmed);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    };

    const sanitized = body.products
      .filter(
        (item): item is Record<string, unknown> =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as { id?: unknown }).id === 'string' &&
          typeof (item as { name?: unknown }).name === 'string' &&
          typeof (item as { price?: unknown }).price === 'number'
      )
      .map((item) => {
        if (item.imageUrl !== undefined && !isSafeImageUrl(item.imageUrl)) {
          const copy = { ...item };
          delete copy.imageUrl;
          return copy;
        }
        return item;
      });

    const store = readStore();
    writeStore({
      ...store,
      products: sanitized,
      updatedAt: new Date().toISOString(),
    });

    res.json({ ok: true, products: sanitized });
  });

  app.put('/api/admin/payment-settings', requireAdmin, (req, res) => {
    const body = (req.body ?? {}) as Partial<StoredPaymentSettings>;
    const allowedTypes = new Set(['cpf', 'cnpj', 'email', 'phone', 'random']);
    const pixKeyType =
      typeof body.pixKeyType === 'string' && allowedTypes.has(body.pixKeyType)
        ? (body.pixKeyType as StoredPaymentSettings['pixKeyType'])
        : 'cpf';

    const nextSettings: StoredPaymentSettings = {
      pixKey: typeof body.pixKey === 'string' ? body.pixKey.trim().slice(0, 120) : '',
      pixKeyType,
      pixMerchantName:
        typeof body.pixMerchantName === 'string' && body.pixMerchantName.trim()
          ? body.pixMerchantName.trim().slice(0, 40)
          : DEFAULT_PAYMENT_SETTINGS.pixMerchantName,
      pixMerchantCity:
        typeof body.pixMerchantCity === 'string' && body.pixMerchantCity.trim()
          ? body.pixMerchantCity.trim().slice(0, 30)
          : DEFAULT_PAYMENT_SETTINGS.pixMerchantCity,
      infinitePayHandle: normalizeHandle(body.infinitePayHandle).slice(0, 64),
    };

    const store = readStore();
    writeStore({
      ...store,
      paymentSettings: nextSettings,
      updatedAt: new Date().toISOString(),
    });

    res.json({ ok: true, paymentSettings: nextSettings });
  });

  // Public customer purchase submission -> recorded privately on server for admin review
  app.post('/api/orders', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawOrderNumber = typeof body.orderNumber === 'string' ? body.orderNumber.trim() : '';
    const orderNumber = /^PAV[A-Za-z0-9-]{4,24}$/.test(rawOrderNumber)
      ? rawOrderNumber
      : `PAV${Date.now().toString().slice(-8)}`;

    const customerName =
      typeof body.customerName === 'string' ? body.customerName.trim().slice(0, 120) : '';
    const customerEmail =
      typeof body.customerEmail === 'string' ? body.customerEmail.trim().slice(0, 140) : '';
    const customerPhone =
      typeof body.customerPhone === 'string' ? body.customerPhone.trim().slice(0, 40) : '';

    if (!customerName || !customerEmail.includes('@') || !customerPhone) {
      res.status(400).json({ error: 'Dados do comprador inválidos para registrar pedido.' });
      return;
    }

    const rawAddr =
      typeof body.address === 'object' && body.address !== null
        ? (body.address as Record<string, unknown>)
        : {};
    const address: StoredOrderAddress = {
      cep: typeof rawAddr.cep === 'string' ? rawAddr.cep.trim().slice(0, 16) : '',
      residenceNumber:
        typeof rawAddr.residenceNumber === 'string'
          ? rawAddr.residenceNumber.trim().slice(0, 30)
          : '',
      streetName:
        typeof rawAddr.streetName === 'string' ? rawAddr.streetName.trim().slice(0, 160) : '',
      neighborhood:
        typeof rawAddr.neighborhood === 'string' ? rawAddr.neighborhood.trim().slice(0, 100) : '',
      referencePoint:
        typeof rawAddr.referencePoint === 'string'
          ? rawAddr.referencePoint.trim().slice(0, 200)
          : '',
      cityState:
        typeof rawAddr.cityState === 'string' ? rawAddr.cityState.trim().slice(0, 100) : '',
      uf: typeof rawAddr.uf === 'string' ? rawAddr.uf.trim().toUpperCase().slice(0, 4) : undefined,
      region: typeof rawAddr.region === 'string' ? rawAddr.region.trim().slice(0, 30) : undefined,
      estimatedDelivery:
        typeof rawAddr.estimatedDelivery === 'string'
          ? rawAddr.estimatedDelivery.trim().slice(0, 120)
          : undefined,
    };

    const allowedMethods = new Set(['credit_card', 'pix', 'whatsapp_assisted']);
    const paymentMethod =
      typeof body.paymentMethod === 'string' && allowedMethods.has(body.paymentMethod)
        ? (body.paymentMethod as StoredOrderRecord['paymentMethod'])
        : 'whatsapp_assisted';

    const rawItems = Array.isArray(body.items) ? body.items : [];
    const items: StoredOrderItem[] = rawItems
      .filter(
        (it): it is Record<string, unknown> =>
          typeof it === 'object' &&
          it !== null &&
          typeof (it as { name?: unknown }).name === 'string' &&
          typeof (it as { quantity?: unknown }).quantity === 'number' &&
          typeof (it as { unitPrice?: unknown }).unitPrice === 'number'
      )
      .slice(0, 50)
      .map((it) => ({
        productId: typeof it.productId === 'string' ? it.productId.slice(0, 80) : '',
        name: (it.name as string).trim().slice(0, 160),
        sku: typeof it.sku === 'string' ? it.sku.trim().slice(0, 60) : '',
        quantity: Math.max(1, Math.min(999, Math.round(it.quantity as number))),
        unitPrice: Math.max(0, Number(it.unitPrice)),
      }));

    if (items.length === 0) {
      res.status(400).json({ error: 'O pedido precisa conter ao menos um item.' });
      return;
    }

    const subtotalAmount = items.reduce((acc, it) => acc + it.unitPrice * it.quantity, 0);
    const rawShipping = typeof body.shippingFee === 'number' ? body.shippingFee : 50;
    const shippingFee = Number.isFinite(rawShipping) && rawShipping >= 0 ? rawShipping : 50;
    const totalAmount = subtotalAmount + shippingFee;

    const existingWebhookStatus = orderStatuses.get(orderNumber);
    const initialStatus: StoredOrderStatus = existingWebhookStatus?.paid
      ? 'pago'
      : 'aguardando_pagamento';

    const newOrder: StoredOrderRecord = {
      orderNumber,
      customerName,
      customerEmail,
      customerPhone,
      address,
      paymentMethod,
      subtotalAmount,
      shippingFee,
      totalAmount,
      items,
      status: initialStatus,
      createdAt: new Date().toISOString(),
      infinitePayUrl: isSafeHttpUrl(body.infinitePayUrl),
    };

    const existingOrders = readOrders();
    const existingSet = new Set(existingOrders.map((o) => o.orderNumber));
    const uniqueOrderNumber = existingSet.has(orderNumber)
      ? `${orderNumber}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`
      : orderNumber;

    newOrder.orderNumber = uniqueOrderNumber;
    writeOrders([newOrder, ...existingOrders].slice(0, 500));

    res.status(201).json({ ok: true, orderNumber: uniqueOrderNumber });
  });

  // Exclusive Admin-Only Orders Management
  app.get('/api/admin/orders', requireAdmin, (_req, res) => {
    const orders = readOrders();
    res.json({ orders });
  });

  app.patch('/api/admin/orders/:orderNumber', requireAdmin, (req, res) => {
    const orderNumber = (req.params.orderNumber || '').trim();
    const body = (req.body ?? {}) as { status?: unknown };
    const allowedStatuses = new Set<StoredOrderStatus>([
      'aguardando_pagamento',
      'pago',
      'em_separacao',
      'enviado',
      'entregue',
      'cancelado',
    ]);

    if (typeof body.status !== 'string' || !allowedStatuses.has(body.status as StoredOrderStatus)) {
      res.status(400).json({ error: 'Status de pedido inválido.' });
      return;
    }

    const nextStatus = body.status as StoredOrderStatus;
    const orders = readOrders();
    let updatedOrder: StoredOrderRecord | null = null;
    const nextOrders = orders.map((order) => {
      if (order.orderNumber !== orderNumber) return order;
      updatedOrder = {
        ...order,
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      };
      return updatedOrder;
    });

    if (!updatedOrder) {
      res.status(404).json({ error: 'Pedido não encontrado.' });
      return;
    }

    writeOrders(nextOrders);
    res.json({ ok: true, order: updatedOrder });
  });

  app.delete('/api/admin/orders/:orderNumber', requireAdmin, (req, res) => {
    const orderNumber = (req.params.orderNumber || '').trim();
    const orders = readOrders();
    const nextOrders = orders.filter((order) => order.orderNumber !== orderNumber);
    if (nextOrders.length === orders.length) {
      res.status(404).json({ error: 'Pedido não encontrado.' });
      return;
    }
    writeOrders(nextOrders);
    res.json({ ok: true });
  });

  app.post('/api/shipping/estimate-by-cep', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'A chave GEMINI_API_KEY não está configurada no painel Configurações > Segredos para detecção automática da região.',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      cep?: unknown;
      cityState?: unknown;
      uf?: unknown;
      streetName?: unknown;
      neighborhood?: unknown;
    };

    const rawCep = typeof body.cep === 'string' ? body.cep : '';
    const digits = rawCep.replace(/\D/g, '');
    if (digits.length !== 8) {
      res.status(400).json({ error: 'Informe um CEP válido com 8 dígitos.' });
      return;
    }

    const cityState = typeof body.cityState === 'string' ? body.cityState.trim().slice(0, 80) : '';
    const ufHint = typeof body.uf === 'string' ? body.uf.trim().toUpperCase().slice(0, 2) : '';
    const neighborhood =
      typeof body.neighborhood === 'string' ? body.neighborhood.trim().slice(0, 80) : '';

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const prompt = [
        `Analise o CEP brasileiro "${digits.slice(0, 5)}-${digits.slice(5)}"`,
        cityState ? `, cidade/UF "${cityState}"` : '',
        ufHint ? `, UF "${ufHint}"` : '',
        neighborhood ? `, bairro "${neighborhood}"` : '',
        '. Identifique exatamente a região do Brasil (Sul, Sudeste, Centro-Oeste, Nordeste ou Norte), a sigla da UF (2 letras), e calcule o prazo estimado de entrega em dias úteis seguindo estritamente a tabela logística:',
        '- Sul (PR, SC, RS; faixas 80000-99999): minDays = 3, maxDays = 5',
        '- Sudeste (SP, RJ, MG, ES; faixas 01000-39999): minDays = 3, maxDays = 5',
        '- Centro-Oeste (DF, GO, MT, MS; faixas 70000-76799 e 78000-79999): minDays = 4, maxDays = 6',
        '- Nordeste (BA, SE, AL, PE, PB, RN, CE, PI, MA; faixas 40000-65999): minDays = 5, maxDays = 7',
        '- Norte (AM, RR, AP, PA, TO, RO, AC; faixas 66000-69999 e 77000-77999): minDays = 5, maxDays = 7',
        'Retorne routeLabel curto em português descrevendo a rota logística (ex.: "Rota Expressa Sul").',
      ].join('');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'Você é um motor logístico especializado em faixas de CEP do Brasil. Responda apenas no JSON estruturado solicitado.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              region: {
                type: Type.STRING,
                enum: ['Sul', 'Sudeste', 'Centro-Oeste', 'Nordeste', 'Norte'],
                description: 'Região geográfica oficial do CEP no Brasil.',
              },
              uf: {
                type: Type.STRING,
                description: 'Sigla da Unidade Federativa (2 letras maiúsculas).',
              },
              minDays: {
                type: Type.INTEGER,
                description: 'Prazo mínimo em dias úteis.',
              },
              maxDays: {
                type: Type.INTEGER,
                description: 'Prazo máximo em dias úteis.',
              },
              routeLabel: {
                type: Type.STRING,
                description: 'Descrição curta da rota logística em português.',
              },
            },
            required: ['region', 'uf', 'minDays', 'maxDays', 'routeLabel'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        region?: string;
        uf?: string;
        minDays?: number;
        maxDays?: number;
        routeLabel?: string;
      };

      const validRegions = new Set(['Sul', 'Sudeste', 'Centro-Oeste', 'Nordeste', 'Norte']);
      if (!parsed.region || !validRegions.has(parsed.region)) {
        res.status(502).json({
          error: 'Não foi possível classificar a região para este CEP. Verifique o CEP digitado.',
        });
        return;
      }

      const minDays = typeof parsed.minDays === 'number' ? Math.max(1, parsed.minDays) : 3;
      const maxDays = typeof parsed.maxDays === 'number' ? Math.max(minDays, parsed.maxDays) : 5;
      const uf =
        typeof parsed.uf === 'string' && parsed.uf.trim()
          ? parsed.uf.trim().toUpperCase().slice(0, 2)
          : ufHint;

      res.json({
        region: parsed.region,
        uf,
        minDays,
        maxDays,
        windowLabel: `${minDays} a ${maxDays} dias úteis`,
        routeLabel:
          typeof parsed.routeLabel === 'string' && parsed.routeLabel.trim()
            ? parsed.routeLabel.trim().slice(0, 60)
            : `Rota ${parsed.region}`,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Erro ao consultar a inteligência artificial para cálculo do prazo.';
      res.status(502).json({ error: msg });
    }
  });

  app.post('/api/payments/infinitepay/checkout', async (req, res) => {
    try {
      const body = req.body ?? {};
      const store = readStore();
      const serverConfiguredHandle =
        normalizeHandle(process.env.INFINITEPAY_HANDLE) ||
        normalizeHandle(store.paymentSettings.infinitePayHandle);
      const handle = serverConfiguredHandle || normalizeHandle(body.handle);

      if (!handle) {
        res.status(400).json({
          error:
            'InfinitePay ainda não configurado pelo administrador. Finalize pelo WhatsApp ou aguarde a ativação.',
          code: 'MISSING_HANDLE',
        });
        return;
      }

      const rawItems: unknown[] = Array.isArray(body.items) ? body.items : [];
      const items: CheckoutItemInput[] = rawItems
        .filter(
          (item: unknown): item is CheckoutItemInput =>
            typeof item === 'object' &&
            item !== null &&
            typeof (item as { description?: unknown }).description === 'string' &&
            typeof (item as { priceCents?: unknown }).priceCents === 'number' &&
            typeof (item as { quantity?: unknown }).quantity === 'number'
        )
        .map((item: CheckoutItemInput) => ({
          description: item.description.slice(0, 120),
          priceCents: Math.max(100, Math.round(item.priceCents)),
          quantity: Math.max(1, Math.round(item.quantity)),
        }));

      if (items.length === 0) {
        res.status(400).json({
          error: 'Nenhum item válido foi informado para cobrança.',
          code: 'EMPTY_ITEMS',
        });
        return;
      }

      const orderNsu =
        typeof body.orderNsu === 'string' && body.orderNsu.trim()
          ? body.orderNsu.trim().slice(0, 64)
          : `PAV-${Date.now()}`;

      const rawBaseUrl =
        process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
          ? process.env.APP_URL.replace(/\/$/, '')
          : `${req.protocol}://${req.get('host')}`;

      const redirectUrl = `${rawBaseUrl}/?order_nsu=${encodeURIComponent(orderNsu)}`;
      const webhookUrl = `${rawBaseUrl}/api/payments/infinitepay/webhook`;

      const apiKey = process.env.INFINITEPAY_API_KEY?.trim();

      const payload: Record<string, unknown> = {
        handle,
        order_nsu: orderNsu,
        redirect_url: redirectUrl,
        webhook_url: webhookUrl,
        items: items.map((it) => ({
          quantity: it.quantity,
          price: it.priceCents,
          description: it.description,
        })),
      };

      if (body.customer && typeof body.customer === 'object') {
        const cust = body.customer as { name?: unknown; phone?: unknown; email?: unknown };
        const cleanCustomer: Record<string, string> = {};
        if (typeof cust.name === 'string' && cust.name.trim()) {
          cleanCustomer.name = cust.name.trim().slice(0, 100);
        }
        if (typeof cust.phone === 'string' && cust.phone.trim()) {
          cleanCustomer.phone_number = cust.phone.trim().slice(0, 30);
        }
        if (typeof cust.email === 'string' && cust.email.trim()) {
          cleanCustomer.email = cust.email.trim().slice(0, 120);
        }
        if (Object.keys(cleanCustomer).length > 0) {
          payload.customer = cleanCustomer;
        }
      }

      const endpoint = apiKey
        ? 'https://api.checkout.infinitepay.io/links'
        : 'https://api.infinitepay.io/invoices/public/checkout/links';

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      };
      if (apiKey) {
        headers['X-Api-Key'] = apiKey;
      }

      const upstreamRes = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      const responseText = await upstreamRes.text();
      let parsed: Record<string, unknown> = {};
      try {
        parsed = responseText ? (JSON.parse(responseText) as Record<string, unknown>) : {};
      } catch {
        parsed = {};
      }

      const checkoutUrl =
        (typeof parsed.url === 'string' && parsed.url) ||
        (typeof parsed.checkout_url === 'string' && parsed.checkout_url) ||
        (typeof parsed.link === 'string' && parsed.link) ||
        '';

      if (!upstreamRes.ok || !checkoutUrl) {
        const upstreamMessage =
          (typeof parsed.message === 'string' && parsed.message) ||
          (typeof parsed.error === 'string' && parsed.error) ||
          `InfinitePay retornou status ${upstreamRes.status}. Verifique se sua InfiniteTag "${handle}" está ativa e com Checkout Integrado habilitado no app InfinitePay.`;

        res.status(upstreamRes.status >= 400 && upstreamRes.status < 500 ? 400 : 502).json({
          error: upstreamMessage,
          code: 'INFINITEPAY_UPSTREAM_ERROR',
          handle,
        });
        return;
      }

      orderStatuses.set(orderNsu, {
        orderNsu,
        paid: false,
      });

      res.json({
        checkoutUrl,
        orderNsu,
        handle,
      });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : 'Erro interno ao conectar com a InfinitePay.',
      });
    }
  });

  app.post('/api/payments/infinitepay/webhook', (req, res) => {
    const body = req.body ?? {};
    const orderNsu =
      typeof body.order_nsu === 'string'
        ? body.order_nsu
        : typeof body.orderNsu === 'string'
          ? body.orderNsu
          : '';

      if (orderNsu) {
        orderStatuses.set(orderNsu, {
          orderNsu,
          paid: true,
          transactionNsu:
            typeof body.transaction_nsu === 'string' ? body.transaction_nsu : undefined,
          amountCents:
            typeof body.paid_amount === 'number'
              ? body.paid_amount
              : typeof body.amount === 'number'
                ? body.amount
                : undefined,
          paidAt: new Date().toISOString(),
        });

        const existingOrders = readOrders();
        let changed = false;
        const updatedOrders = existingOrders.map((order) => {
          if (order.orderNumber === orderNsu && order.status === 'aguardando_pagamento') {
            changed = true;
            return {
              ...order,
              status: 'pago' as StoredOrderStatus,
              updatedAt: new Date().toISOString(),
            };
          }
          return order;
        });
        if (changed) {
          writeOrders(updatedOrders);
        }
      }

      res.status(200).json({ received: true });
    });

  app.get('/api/payments/infinitepay/status/:orderNsu', (req, res) => {
    const record = orderStatuses.get(req.params.orderNsu);
    res.json(
      record ?? {
        orderNsu: req.params.orderNsu,
        paid: false,
      }
    );
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
