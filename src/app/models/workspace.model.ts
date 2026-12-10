export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type WorkspaceSection =
  | 'overview'
  | 'api'
  | 'docs'
  | 'notes'
  | 'diagrams'
  | 'kanban'
  | 'calendar'
  | 'vault'
  | 'ai';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface ProjectSummary {
  id: string;
  userId: string;
  name: string;
  code: string;
  description: string;
  environment: 'Desarrollo' | 'Staging' | 'Producción';
  baseUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface KeyValuePair {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

export interface ApiAuthConfig {
  type: 'none' | 'bearer' | 'apikey' | 'basic';
  token?: string;
  headerName?: string;
  headerValue?: string;
  username?: string;
  password?: string;
}

export interface ApiResponseSnapshot {
  status: number;
  statusText: string;
  durationMs: number;
  sizeBytes: number;
  headers: Record<string, string>;
  body: string;
  capturedAt: string;
}

export interface ApiEndpoint {
  id: string;
  projectId: string;
  name: string;
  folder: string;
  method: HttpMethod;
  url: string;
  description: string;
  params: KeyValuePair[];
  headers: KeyValuePair[];
  auth: ApiAuthConfig;
  bodyType: 'none' | 'json' | 'form';
  bodyContent: string;
  lastResponse?: ApiResponseSnapshot;
  updatedAt: string;
}

export interface DocPage {
  id: string;
  projectId: string;
  title: string;
  category: string;
  content: string;
  linkedApiIds: string[];
  updatedAt: string;
}

export interface ProjectNote {
  id: string;
  projectId: string;
  title: string;
  category: string;
  content: string;
  pinned: boolean;
  updatedAt: string;
}

export type DiagramNodeKind =
  | 'client'
  | 'gateway'
  | 'service'
  | 'database'
  | 'cache'
  | 'external';

export interface DiagramNode {
  id: string;
  kind: DiagramNodeKind;
  label: string;
  subtitle: string;
  x: number;
  y: number;
}

export interface DiagramEdge {
  id: string;
  from: string;
  to: string;
  label: string;
}

export interface ArchitectureDiagram {
  id: string;
  projectId: string;
  name: string;
  description: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  updatedAt: string;
}

export type KanbanColumnId = 'todo' | 'in_progress' | 'review' | 'done';

export interface KanbanTask {
  id: string;
  projectId: string;
  title: string;
  description: string;
  column: KanbanColumnId;
  priority: 'Baja' | 'Media' | 'Alta' | 'Crítica';
  assignee: string;
  dueDate: string;
  tag: string;
  order: number;
  updatedAt: string;
}

export interface CalendarEvent {
  id: string;
  projectId: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  eventType: 'Consulta' | 'Revisión API' | 'Sprint' | 'Despliegue';
  attendeeEmail: string;
  notes: string;
  linkedApiId?: string;
  updatedAt: string;
}

export interface CredentialItem {
  id: string;
  projectId: string;
  name: string;
  kind: 'API Key' | 'Token Bearer' | 'Base de Datos' | 'OAuth / Secreto' | 'Variable Entorno';
  environment: 'Desarrollo' | 'Staging' | 'Producción';
  usernameOrKey: string;
  secretValue: string;
  notes: string;
  updatedAt: string;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface ProjectWorkspaceBundle {
  project: ProjectSummary;
  apis: ApiEndpoint[];
  docs: DocPage[];
  notes: ProjectNote[];
  diagrams: ArchitectureDiagram[];
  tasks: KanbanTask[];
  events: CalendarEvent[];
  credentials: CredentialItem[];
}
