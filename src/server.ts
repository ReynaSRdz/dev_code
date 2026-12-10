import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import { GoogleGenAI } from '@google/genai';
import express, { NextFunction, Request, Response } from 'express';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path, { join } from 'node:path';
import type {
  AiChatMessage,
  ApiEndpoint,
  ArchitectureDiagram,
  AuthUser,
  CalendarEvent,
  CredentialItem,
  DocPage,
  KanbanTask,
  ProjectNote,
  ProjectSummary,
  ProjectWorkspaceBundle,
} from './app/models/workspace.model';

const browserDistFolder = join(import.meta.dirname, '../browser');
const app = express();
const angularApp = new AngularNodeAppEngine();

app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

// ---------- Server-side persistence & crypto setup ----------

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_FILE = path.resolve(DATA_DIR, 'workspace.json');
if (!STORE_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid store file path resolution');
}

const SESSION_SECRET =
  process.env['SESSION_SECRET'] || crypto.randomBytes(32).toString('hex');

interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
}

interface WorkspaceStore {
  users: StoredUser[];
  projects: ProjectSummary[];
  apis: ApiEndpoint[];
  docs: DocPage[];
  notes: ProjectNote[];
  diagrams: ArchitectureDiagram[];
  tasks: KanbanTask[];
  events: CalendarEvent[];
  credentials: CredentialItem[];
}

function emptyStore(): WorkspaceStore {
  return {
    users: [],
    projects: [],
    apis: [],
    docs: [],
    notes: [],
    diagrams: [],
    tasks: [],
    events: [],
    credentials: [],
  };
}

function loadStore(): WorkspaceStore {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_FILE)) {
      const initial = emptyStore();
      fs.writeFileSync(STORE_FILE, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<WorkspaceStore>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      apis: Array.isArray(parsed.apis) ? parsed.apis : [],
      docs: Array.isArray(parsed.docs) ? parsed.docs : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      diagrams: Array.isArray(parsed.diagrams) ? parsed.diagrams : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      credentials: Array.isArray(parsed.credentials) ? parsed.credentials : [],
    };
  } catch {
    return emptyStore();
  }
}

function saveStore(store: WorkspaceStore): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = path.resolve(DATA_DIR, `workspace.${crypto.randomUUID()}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temp store path');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpFile, STORE_FILE);
}

// ---------- Password hashing & signed Bearer tokens ----------

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const computed = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

function signToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      uid: userId,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
      jti: crypto.randomUUID(),
    }),
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
      exp?: number;
    };
    if (!parsed.uid || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return parsed.uid;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  authUser?: AuthUser;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesión no iniciada o token ausente.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const uid = verifyToken(token);
  if (!uid) {
    res.status(401).json({ error: 'Sesión expirada o inválida. Vuelve a iniciar sesión.' });
    return;
  }
  const store = loadStore();
  const user = store.users.find((u) => u.id === uid);
  if (!user) {
    res.status(401).json({ error: 'Usuario no encontrado.' });
    return;
  }
  req.authUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
  next();
}

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

// ---------- Starter project generator (optional on register) ----------

function createStarterProjectForUser(userId: string): {
  project: ProjectSummary;
  apis: ApiEndpoint[];
  docs: DocPage[];
  notes: ProjectNote[];
  diagrams: ArchitectureDiagram[];
  tasks: KanbanTask[];
  events: CalendarEvent[];
  credentials: CredentialItem[];
} {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  const projectId = `proj_${crypto.randomUUID().slice(0, 8)}`;

  const project: ProjectSummary = {
    id: projectId,
    userId,
    name: 'Portal Pagos Cloud',
    code: 'PPC-01',
    description:
      'Plataforma central de facturación, webhooks y conciliación bancaria con microservicios.',
    environment: 'Desarrollo',
    baseUrl: 'https://jsonplaceholder.typicode.com',
    createdAt: now,
    updatedAt: now,
  };

  const api1Id = `api_${crypto.randomUUID().slice(0, 8)}`;
  const api2Id = `api_${crypto.randomUUID().slice(0, 8)}`;

  const apis: ApiEndpoint[] = [
    {
      id: api1Id,
      projectId,
      name: 'Listar órdenes de pago',
      folder: 'Órdenes',
      method: 'GET',
      url: 'https://jsonplaceholder.typicode.com/posts',
      description: 'Obtiene el listado paginado de órdenes registradas en el sistema.',
      params: [{ id: 'p1', key: '_limit', value: '5', enabled: true }],
      headers: [
        { id: 'h1', key: 'Accept', value: 'application/json', enabled: true },
        { id: 'h2', key: 'X-Client-App', value: 'DevCore', enabled: true },
      ],
      auth: { type: 'none' },
      bodyType: 'none',
      bodyContent: '',
      lastResponse: {
        status: 200,
        statusText: 'OK',
        durationMs: 142,
        sizeBytes: 1240,
        headers: { 'content-type': 'application/json; charset=utf-8' },
        body: '[\n  {\n    "userId": 1,\n    "id": 1,\n    "title": "Orden de cobro #1042",\n    "body": "Estado: Liquidada"\n  }\n]',
        capturedAt: now,
      },
      updatedAt: now,
    },
    {
      id: api2Id,
      projectId,
      name: 'Crear transacción',
      folder: 'Órdenes',
      method: 'POST',
      url: 'https://jsonplaceholder.typicode.com/posts',
      description: 'Registra una nueva intención de pago con validación idempotente.',
      params: [],
      headers: [
        { id: 'h3', key: 'Content-Type', value: 'application/json', enabled: true },
      ],
      auth: { type: 'bearer', token: '{{PAYMENT_GATEWAY_TOKEN}}' },
      bodyType: 'json',
      bodyContent: JSON.stringify(
        {
          customerId: 'cus_84920',
          amountCents: 24900,
          currency: 'MXN',
          reference: 'INV-2026-009',
        },
        null,
        2,
      ),
      updatedAt: now,
    },
  ];

  const docs: DocPage[] = [
    {
      id: `doc_${crypto.randomUUID().slice(0, 8)}`,
      projectId,
      title: 'Especificación de API de Pagos',
      category: 'Contratos API',
      content:
        '# Especificación de API de Pagos\n\nEste documento centraliza los contratos REST del módulo de órdenes y transacciones de **Portal Pagos Cloud**.\n\n## Convenciones generales\n- Todas las respuestas utilizan codificación UTF-8 y `application/json`.\n- Las fechas se expresan en formato ISO-8601 UTC.\n- Los montos monetarios se envían en centavos enteros para evitar pérdida de precisión.\n\n## Endpoints registrados\nUsa el botón **Insertar desde API** en la barra superior para incrustar encabezados, cuerpos y respuestas capturadas directamente desde el explorador estilo Postman.',
      linkedApiIds: [api1Id, api2Id],
      updatedAt: now,
    },
  ];

  const notes: ProjectNote[] = [
    {
      id: `note_${crypto.randomUUID().slice(0, 8)}`,
      projectId,
      title: 'Checklist de despliegue a Staging',
      category: 'Operaciones',
      content:
        '1. Verificar rotación de llaves HMAC antes del corte.\n2. Confirmar timeout de 8s en el gateway de conciliación.\n3. Validar reintentos exponenciales en webhooks.',
      pinned: true,
      updatedAt: now,
    },
  ];

  const diagrams: ArchitectureDiagram[] = [
    {
      id: `diag_${crypto.randomUUID().slice(0, 8)}`,
      projectId,
      name: 'Arquitectura Core de Pagos',
      description: 'Flujo principal desde la aplicación cliente hacia el motor de pagos y base de datos.',
      nodes: [
        {
          id: 'n1',
          kind: 'client',
          label: 'Portal Web Angular',
          subtitle: 'SPA / HTTPS',
          x: 60,
          y: 160,
        },
        {
          id: 'n2',
          kind: 'gateway',
          label: 'API Gateway',
          subtitle: 'Auth + Rate Limit',
          x: 310,
          y: 160,
        },
        {
          id: 'n3',
          kind: 'service',
          label: 'Servicio de Pagos',
          subtitle: 'Node / Express',
          x: 560,
          y: 90,
        },
        {
          id: 'n4',
          kind: 'database',
          label: 'Ledger DB',
          subtitle: 'PostgreSQL 16',
          x: 820,
          y: 90,
        },
        {
          id: 'n5',
          kind: 'cache',
          label: 'Cola Webhooks',
          subtitle: 'Redis Streams',
          x: 560,
          y: 250,
        },
      ],
      edges: [
        { id: 'e1', from: 'n1', to: 'n2', label: 'HTTPS / JSON' },
        { id: 'e2', from: 'n2', to: 'n3', label: 'REST / Bearer' },
        { id: 'e3', from: 'n3', to: 'n4', label: 'SQL Transaccional' },
        { id: 'e4', from: 'n3', to: 'n5', label: 'Evento Pago' },
      ],
      updatedAt: now,
    },
  ];

  const tasks: KanbanTask[] = [
    {
      id: `task_${crypto.randomUUID().slice(0, 8)}`,
      projectId,
      title: 'Documentar código de error 422 en transacciones',
      description: 'Agregar ejemplos de payload inválido y tabla de códigos en la sección de Documentación.',
      column: 'todo',
      priority: 'Alta',
      assignee: 'Equipo Backend',
      dueDate: today,
      tag: 'Documentación',
      order: 0,
      updatedAt: now,
    },
    {
      id: `task_${crypto.randomUUID().slice(0, 8)}`,
      projectId,
      title: 'Probar endpoint Crear transacción en Postman',
      description: 'Validar encabezados de idempotencia y respuesta HTTP 201.',
      column: 'in_progress',
      priority: 'Crítica',
      assignee: 'QA API',
      dueDate: today,
      tag: 'APIs',
      order: 0,
      updatedAt: now,
    },
    {
      id: `task_${crypto.randomUUID().slice(0, 8)}`,
      projectId,
      title: 'Revisar diagrama de cola de webhooks',
      description: 'Confirmar política de reintentos con arquitectura.',
      column: 'review',
      priority: 'Media',
      assignee: 'Arquitectura',
      dueDate: today,
      tag: 'Arquitectura',
      order: 0,
      updatedAt: now,
    },
  ];

  const events: CalendarEvent[] = [
    {
      id: `evt_${crypto.randomUUID().slice(0, 8)}`,
      projectId,
      title: 'Revisión de contrato API Órdenes',
      date: today,
      startTime: '10:00',
      endTime: '11:00',
      eventType: 'Revisión API',
      attendeeEmail: '',
      notes: 'Validar campos de respuesta junto con el equipo frontend.',
      linkedApiId: api1Id,
      updatedAt: now,
    },
  ];

  const credentials: CredentialItem[] = [
    {
      id: `cred_${crypto.randomUUID().slice(0, 8)}`,
      projectId,
      name: 'Gateway Sandbox Key',
      kind: 'API Key',
      environment: 'Desarrollo',
      usernameOrKey: 'X-API-Key',
      secretValue: 'pk_test_ejemplo_reemplazar_por_tu_clave',
      notes: 'Llave de pruebas para pruebas locales en el explorador de APIs.',
      updatedAt: now,
    },
  ];

  return { project, apis, docs, notes, diagrams, tasks, events, credentials };
}

// ---------- Auth endpoints ----------

app.post('/api/auth/register', (req: Request, res: Response) => {
  const name = cleanStr(req.body?.name, 80);
  const email = cleanStr(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const includeSample = Boolean(req.body?.includeSample);

  if (!name || name.length < 2) {
    res.status(400).json({ error: 'Ingresa un nombre válido (mínimo 2 caracteres).' });
    return;
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Ingresa un correo electrónico válido.' });
    return;
  }
  if (password.length < 6 || password.length > 128) {
    res.status(400).json({ error: 'La contraseña debe tener entre 6 y 128 caracteres.' });
    return;
  }

  const store = loadStore();
  if (store.users.some((u) => u.email === email)) {
    res.status(409).json({ error: 'Ya existe una cuenta registrada con ese correo.' });
    return;
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const user: StoredUser = {
    id: `usr_${crypto.randomUUID().slice(0, 12)}`,
    name,
    email,
    salt,
    passwordHash: hashPassword(password, salt),
    createdAt: new Date().toISOString(),
  };

  store.users.push(user);

  if (includeSample) {
    const starter = createStarterProjectForUser(user.id);
    store.projects.push(starter.project);
    store.apis.push(...starter.apis);
    store.docs.push(...starter.docs);
    store.notes.push(...starter.notes);
    store.diagrams.push(...starter.diagrams);
    store.tasks.push(...starter.tasks);
    store.events.push(...starter.events);
    store.credentials.push(...starter.credentials);
  }

  saveStore(store);

  const token = signToken(user.id);
  const publicUser: AuthUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
  res.status(201).json({ token, user: publicUser });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const email = cleanStr(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400).json({ error: 'Ingresa tu correo y contraseña.' });
    return;
  }

  const store = loadStore();
  const user = store.users.find((u) => u.email === email);
  if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
    res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
    return;
  }

  const token = signToken(user.id);
  const publicUser: AuthUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
  res.json({ token, user: publicUser });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
  res.json({ user: req.authUser });
});

// ---------- Projects & Workspace Endpoints ----------

function assertProjectOwner(
  store: WorkspaceStore,
  projectId: string,
  userId: string,
): ProjectSummary | null {
  const project = store.projects.find((p) => p.id === projectId && p.userId === userId);
  return project ?? null;
}

app.get('/api/projects', requireAuth, (req: AuthedRequest, res: Response) => {
  const store = loadStore();
  const projects = store.projects
    .filter((p) => p.userId === req.authUser!.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  res.json({ projects });
});

app.post('/api/projects', requireAuth, (req: AuthedRequest, res: Response) => {
  const name = cleanStr(req.body?.name, 80);
  const code = cleanStr(req.body?.code, 16) || 'PRJ';
  const description = cleanStr(req.body?.description, 400);
  const baseUrl = cleanStr(req.body?.baseUrl, 240);
  const environment =
    req.body?.environment === 'Staging' || req.body?.environment === 'Producción'
      ? req.body.environment
      : 'Desarrollo';

  if (!name) {
    res.status(400).json({ error: 'El nombre del proyecto es obligatorio.' });
    return;
  }

  const store = loadStore();
  const now = new Date().toISOString();
  const project: ProjectSummary = {
    id: `proj_${crypto.randomUUID().slice(0, 8)}`,
    userId: req.authUser!.id,
    name,
    code: code.toUpperCase(),
    description,
    environment,
    baseUrl,
    createdAt: now,
    updatedAt: now,
  };

  store.projects.push(project);
  saveStore(store);
  res.status(201).json({ project });
});

app.patch('/api/projects/:projectId', requireAuth, (req: AuthedRequest, res: Response) => {
  const projectId = cleanStr(req.params['projectId'], 64);
  const store = loadStore();
  const project = assertProjectOwner(store, projectId, req.authUser!.id);
  if (!project) {
    res.status(404).json({ error: 'Proyecto no encontrado.' });
    return;
  }

  if (typeof req.body?.name === 'string' && req.body.name.trim()) {
    project.name = cleanStr(req.body.name, 80);
  }
  if (typeof req.body?.code === 'string' && req.body.code.trim()) {
    project.code = cleanStr(req.body.code, 16).toUpperCase();
  }
  if (typeof req.body?.description === 'string') {
    project.description = cleanStr(req.body.description, 400);
  }
  if (typeof req.body?.baseUrl === 'string') {
    project.baseUrl = cleanStr(req.body.baseUrl, 240);
  }
  if (
    req.body?.environment === 'Desarrollo' ||
    req.body?.environment === 'Staging' ||
    req.body?.environment === 'Producción'
  ) {
    project.environment = req.body.environment;
  }
  project.updatedAt = new Date().toISOString();
  saveStore(store);
  res.json({ project });
});

app.delete('/api/projects/:projectId', requireAuth, (req: AuthedRequest, res: Response) => {
  const projectId = cleanStr(req.params['projectId'], 64);
  const store = loadStore();
  const project = assertProjectOwner(store, projectId, req.authUser!.id);
  if (!project) {
    res.status(404).json({ error: 'Proyecto no encontrado.' });
    return;
  }

  store.projects = store.projects.filter((p) => p.id !== projectId);
  store.apis = store.apis.filter((i) => i.projectId !== projectId);
  store.docs = store.docs.filter((i) => i.projectId !== projectId);
  store.notes = store.notes.filter((i) => i.projectId !== projectId);
  store.diagrams = store.diagrams.filter((i) => i.projectId !== projectId);
  store.tasks = store.tasks.filter((i) => i.projectId !== projectId);
  store.events = store.events.filter((i) => i.projectId !== projectId);
  store.credentials = store.credentials.filter((i) => i.projectId !== projectId);
  saveStore(store);
  res.json({ deleted: true });
});

app.get('/api/projects/:projectId/bundle', requireAuth, (req: AuthedRequest, res: Response) => {
  const projectId = cleanStr(req.params['projectId'], 64);
  const store = loadStore();
  const project = assertProjectOwner(store, projectId, req.authUser!.id);
  if (!project) {
    res.status(404).json({ error: 'Proyecto no encontrado.' });
    return;
  }

  const bundle: ProjectWorkspaceBundle = {
    project,
    apis: store.apis.filter((i) => i.projectId === projectId),
    docs: store.docs.filter((i) => i.projectId === projectId),
    notes: store.notes.filter((i) => i.projectId === projectId),
    diagrams: store.diagrams.filter((i) => i.projectId === projectId),
    tasks: store.tasks.filter((i) => i.projectId === projectId),
    events: store.events.filter((i) => i.projectId === projectId),
    credentials: store.credentials.filter((i) => i.projectId === projectId),
  };

  res.json(bundle);
});

// Generic project-scoped collection sync endpoints (strict ownership & projectId isolation)
type ProjectEntityKey =
  | 'apis'
  | 'docs'
  | 'notes'
  | 'diagrams'
  | 'tasks'
  | 'events'
  | 'credentials';

const ALLOWED_COLLECTIONS: ReadonlySet<ProjectEntityKey> = new Set([
  'apis',
  'docs',
  'notes',
  'diagrams',
  'tasks',
  'events',
  'credentials',
]);

app.put(
  '/api/projects/:projectId/:collection',
  requireAuth,
  (req: AuthedRequest, res: Response) => {
    const projectId = cleanStr(req.params['projectId'], 64);
    const collection = cleanStr(req.params['collection'], 32) as ProjectEntityKey;

    if (!ALLOWED_COLLECTIONS.has(collection)) {
      res.status(400).json({ error: 'Colección inválida.' });
      return;
    }

    if (!Array.isArray(req.body?.items)) {
      res.status(400).json({ error: 'El arreglo de elementos es obligatorio.' });
      return;
    }

    const store = loadStore();
    const project = assertProjectOwner(store, projectId, req.authUser!.id);
    if (!project) {
      res.status(404).json({ error: 'Proyecto no encontrado.' });
      return;
    }

    const sanitizedItems = (req.body.items as Record<string, unknown>[])
      .slice(0, 250)
      .map((item) => ({
        ...item,
        id: cleanStr(item['id'], 64) || `${collection}_${crypto.randomUUID().slice(0, 8)}`,
        projectId,
        updatedAt: new Date().toISOString(),
      }));

    // Replace only items belonging to this projectId; never touch other projects!
    const otherItems = (store[collection] as { projectId: string }[]).filter(
      (existing) => existing.projectId !== projectId,
    );

    (store[collection] as unknown[]) = [...otherItems, ...sanitizedItems];
    project.updatedAt = new Date().toISOString();
    saveStore(store);

    res.json({ items: sanitizedItems });
  },
);

// ---------- SSRF-hardened API Proxy (Postman-style runner) ----------

function isPrivateOrBlockedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4) return true;
    const [a, b] = parts as [number, number, number, number];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (
      normalized === '::' ||
      normalized === '::1' ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('fe80') ||
      normalized.startsWith('::ffff:127.') ||
      normalized.startsWith('::ffff:10.') ||
      normalized.startsWith('::ffff:192.168.') ||
      normalized.startsWith('::ffff:169.254.')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

async function validateExternalTargetUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('La URL ingresada no tiene un formato válido.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Solo se permiten protocolos http:// o https://.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('No se permiten credenciales embebidas directamente en la URL.');
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal'
  ) {
    throw new Error('Por seguridad, no se permiten consultas a hosts locales o internos.');
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrBlockedIp(hostname)) {
      throw new Error('Por seguridad, no se permiten direcciones IP privadas o reservadas.');
    }
    return parsed;
  }

  const records = await dns.lookup(hostname, { all: true });
  if (!records.length) {
    throw new Error('No fue posible resolver el dominio destino.');
  }
  for (const rec of records) {
    if (isPrivateOrBlockedIp(rec.address)) {
      throw new Error('El dominio apunta a una dirección IP interna bloqueada por seguridad.');
    }
  }

  return parsed;
}

const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD']);

app.post('/api/proxy-request', requireAuth, async (req: AuthedRequest, res: Response) => {
  const method = typeof req.body?.method === 'string' ? req.body.method.toUpperCase() : 'GET';
  const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
  const headersInput =
    req.body?.headers && typeof req.body.headers === 'object'
      ? (req.body.headers as Record<string, unknown>)
      : {};
  const bodyContent = typeof req.body?.body === 'string' ? req.body.body : undefined;

  if (!ALLOWED_METHODS.has(method)) {
    res.status(400).json({ error: 'Método HTTP no permitido.' });
    return;
  }

  let targetUrl: URL;
  try {
    targetUrl = await validateExternalTargetUrl(rawUrl);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'URL inválida.',
    });
    return;
  }

  const sanitizedHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(headersInput)) {
    if (typeof v !== 'string') continue;
    const keyLower = k.trim().toLowerCase();
    if (
      !keyLower ||
      keyLower === 'host' ||
      keyLower === 'content-length' ||
      keyLower === 'connection'
    ) {
      continue;
    }
    sanitizedHeaders[k.trim()] = v;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  const startedAt = Date.now();

  try {
    const fetchOptions: RequestInit = {
      method,
      headers: sanitizedHeaders,
      redirect: 'manual',
      signal: controller.signal,
    };

    if (method !== 'GET' && method !== 'HEAD' && bodyContent !== undefined && bodyContent !== '') {
      fetchOptions.body = bodyContent;
    }

    const upstreamRes = await fetch(targetUrl.toString(), fetchOptions);
    const durationMs = Date.now() - startedAt;

    const rawBuffer = await upstreamRes.arrayBuffer();
    const maxBytes = 1024 * 1024;
    const truncated = rawBuffer.byteLength > maxBytes;
    const slicedBuffer = truncated ? rawBuffer.slice(0, maxBytes) : rawBuffer;
    const textBody = new TextDecoder('utf-8', { fatal: false }).decode(slicedBuffer);

    const responseHeaders: Record<string, string> = {};
    upstreamRes.headers.forEach((value, key) => {
      responseHeaders[key] = value;
    });

    let formattedBody = textBody;
    const contentType = responseHeaders['content-type'] ?? '';
    if (contentType.includes('application/json') && !truncated) {
      try {
        formattedBody = JSON.stringify(JSON.parse(textBody), null, 2);
      } catch {
        // Keep raw text if upstream JSON is malformed
      }
    }

    res.json({
      status: upstreamRes.status,
      statusText: upstreamRes.statusText || (upstreamRes.ok ? 'OK' : 'Error'),
      durationMs,
      sizeBytes: rawBuffer.byteLength,
      headers: responseHeaders,
      body: truncated
        ? `${formattedBody}\n\n[Respuesta truncada a 1 MB para visualización]`
        : formattedBody,
      capturedAt: new Date().toISOString(),
    });
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    const isAbort = err instanceof Error && err.name === 'AbortError';
    res.status(502).json({
      error: isAbort
        ? 'La consulta superó el tiempo máximo de espera (12s).'
        : `No se pudo completar la consulta externa: ${err instanceof Error ? err.message : 'Error de red'}`,
      durationMs,
    });
  } finally {
    clearTimeout(timeout);
  }
});

// ---------- Gemini AI Doc-Grounded Chat ----------

app.post('/api/ai/chat', requireAuth, async (req: AuthedRequest, res: Response) => {
  const projectId = cleanStr(req.body?.projectId, 64);
  const message = cleanStr(req.body?.message, 4000);
  const history = Array.isArray(req.body?.history)
    ? (req.body.history as AiChatMessage[]).slice(-10)
    : [];

  if (!projectId || !message) {
    res.status(400).json({ error: 'Falta el proyecto o el mensaje de consulta.' });
    return;
  }

  const store = loadStore();
  const project = assertProjectOwner(store, projectId, req.authUser!.id);
  if (!project) {
    res.status(404).json({ error: 'Proyecto no encontrado.' });
    return;
  }

  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) {
    res.status(503).json({
      error:
        'La variable GEMINI_API_KEY no está configurada en el entorno.',
    });
    return;
  }

  // Build non-secret project context exclusively from the active project
  const projectDocs = store.docs.filter((d) => d.projectId === projectId);
  const projectApis = store.apis.filter((a) => a.projectId === projectId);
  const projectNotes = store.notes.filter((n) => n.projectId === projectId);
  const projectDiagrams = store.diagrams.filter((d) => d.projectId === projectId);
  const projectTasks = store.tasks.filter((t) => t.projectId === projectId);

  const safeApiSummary = projectApis.map((api) => ({
    nombre: api.name,
    carpeta: api.folder,
    metodo: api.method,
    url: api.url,
    descripcion: api.description,
    parametros: api.params.filter((p) => p.enabled).map((p) => `${p.key}=${p.value}`),
    encabezados: api.headers
      .filter((h) => h.enabled)
      .map((h) => {
        const lower = h.key.toLowerCase();
        const isSensitive =
          lower.includes('auth') || lower.includes('key') || lower.includes('token');
        return `${h.key}: ${isSensitive ? '[REDACTADO]' : h.value}`;
      }),
    tipoBody: api.bodyType,
    bodyEjemplo: api.bodyContent ? api.bodyContent.slice(0, 1200) : '',
    ultimaRespuesta: api.lastResponse
      ? {
          status: api.lastResponse.status,
          bodySnippet: api.lastResponse.body.slice(0, 1000),
        }
      : null,
  }));

  const contextBlock = [
    `PROYECTO ACTIVO: ${project.name} (${project.code})`,
    `Entorno: ${project.environment} | URL Base: ${project.baseUrl || 'No definida'}`,
    `Descripción: ${project.description || 'Sin descripción'}`,
    '',
    '=== DOCUMENTACIÓN TÉCNICA ===',
    projectDocs.length
      ? projectDocs
          .map(
            (d) =>
              `## [${d.category}] ${d.title}\n${d.content.slice(0, 4000)}`,
          )
          .join('\n\n')
      : 'Sin páginas de documentación todavía.',
    '',
    '=== ENDPOINTS DE API (POSTMAN) ===',
    safeApiSummary.length
      ? JSON.stringify(safeApiSummary, null, 2)
      : 'Sin endpoints registrados.',
    '',
    '=== DIAGRAMAS DE ARQUITECTURA ===',
    projectDiagrams.length
      ? projectDiagrams
          .map((diag) => {
            const nodes = diag.nodes.map((n) => `- ${n.label} (${n.kind}: ${n.subtitle})`).join('\n');
            const edges = diag.edges
              .map((e) => {
                const from = diag.nodes.find((n) => n.id === e.from)?.label ?? e.from;
                const to = diag.nodes.find((n) => n.id === e.to)?.label ?? e.to;
                return `- ${from} -> ${to} [${e.label}]`;
              })
              .join('\n');
            return `Diagrama: ${diag.name}\nComponentes:\n${nodes}\nConexiones:\n${edges}`;
          })
          .join('\n\n')
      : 'Sin diagramas registrados.',
    '',
    '=== NOTAS DEL PROYECTO ===',
    projectNotes.length
      ? projectNotes.map((n) => `- [${n.category}] ${n.title}: ${n.content.slice(0, 800)}`).join('\n')
      : 'Sin notas.',
    '',
    '=== ACTIVIDADES KANBAN ===',
    projectTasks.length
      ? projectTasks.map((t) => `- [${t.column}] ${t.title} (Prioridad: ${t.priority})`).join('\n')
      : 'Sin actividades.',
  ].join('\n');

  const conversationHistory = history
    .map((m) => `${m.role === 'user' ? 'Usuario' : 'Asistente'}: ${m.content}`)
    .join('\n');

  const systemInstruction = `Eres el Asistente Técnico de DevCore para el proyecto "${project.name}".
Responde siempre en español de forma clara, estructurada y práctica.
Basa tus respuestas en la documentación, endpoints de API, diagramas de arquitectura, notas y tareas proporcionadas del proyecto activo.
Si te piden redactar documentación, casos de prueba, ejemplos cURL o explicar la arquitectura, usa los nombres reales de los endpoints, rutas, cuerpos y componentes del proyecto.
Si falta información en la documentación actual, indícalo con claridad y sugiere cómo completarla.
Nunca inventes credenciales ni expongas secretos.`;

  const prompt = `${contextBlock}\n\n=== HISTORIAL RECIENTE ===\n${conversationHistory || 'Inicio de conversación'}\n\n=== CONSULTA ACTUAL ===\nUsuario: ${message}`;

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {},
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction,
      },
    });

    const reply = response.text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'El modelo no devolvió una respuesta válida.' });
      return;
    }

    res.json({ reply });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error('Gemini API error:', errMsg);
    res.status(502).json({
      error: `Error al consultar el asistente de IA: ${errMsg}`,
    });
  }
});

// ---------- Static files & Angular SSR fallback ----------

app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

export const reqHandler = createNodeRequestHandler(app);
