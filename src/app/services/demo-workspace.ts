import type {
  ApiEndpoint,
  AiChatMessage,
  ArchitectureDiagram,
  AuthUser,
  CalendarEvent,
  CredentialItem,
  DocPage,
  KanbanTask,
  ProjectNote,
  ProjectSummary,
} from '../models/workspace.model';

export interface DemoWorkspace {
  user: AuthUser;
  projects: ProjectSummary[];
  apis: ApiEndpoint[];
  docs: DocPage[];
  notes: ProjectNote[];
  diagrams: ArchitectureDiagram[];
  tasks: KanbanTask[];
  events: CalendarEvent[];
  credentials: CredentialItem[];
  activeProjectId: string;
  aiMessagesByProject?: Record<string, AiChatMessage[]>;
}

export function createDemoWorkspace(): DemoWorkspace {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  const projectId = 'demo-project';
  const firstApiId = 'demo-api-orders';
  const secondApiId = 'demo-api-create';

  return {
    user: {
      id: 'demo-user',
      name: 'Visitante',
      email: 'demo@devcore.local',
      createdAt: now,
    },
    projects: [
      {
        id: projectId,
        userId: 'demo-user',
        name: 'Portal Pagos Cloud',
        code: 'PPC-01',
        description:
          'Demo de una plataforma de facturación, webhooks y conciliación bancaria.',
        environment: 'Desarrollo',
        baseUrl: 'https://jsonplaceholder.typicode.com',
        createdAt: now,
        updatedAt: now,
      },
    ],
    apis: [
      {
        id: firstApiId,
        projectId,
        name: 'Listar órdenes de pago',
        folder: 'Órdenes',
        method: 'GET',
        url: 'https://jsonplaceholder.typicode.com/posts',
        description: 'Obtiene una lista de órdenes de ejemplo.',
        params: [{ id: 'demo-param-limit', key: '_limit', value: '5', enabled: true }],
        headers: [{ id: 'demo-header-accept', key: 'Accept', value: 'application/json', enabled: true }],
        auth: { type: 'none' },
        bodyType: 'none',
        bodyContent: '',
        updatedAt: now,
      },
      {
        id: secondApiId,
        projectId,
        name: 'Crear transacción de ejemplo',
        folder: 'Órdenes',
        method: 'POST',
        url: 'https://jsonplaceholder.typicode.com/posts',
        description: 'Ejemplo de creación de un recurso de prueba.',
        params: [],
        headers: [{ id: 'demo-header-content-type', key: 'Content-Type', value: 'application/json', enabled: true }],
        auth: { type: 'none' },
        bodyType: 'json',
        bodyContent: JSON.stringify(
          { title: 'Pago de ejemplo', amount: 249, currency: 'MXN' },
          null,
          2,
        ),
        updatedAt: now,
      },
    ],
    docs: [
      {
        id: 'demo-doc-api',
        projectId,
        title: 'Especificación de API de Pagos',
        category: 'Contratos API',
        content:
          '# API de Pagos\n\nEsta documentación de ejemplo describe los endpoints REST del proyecto.\n\n## Convenciones\n- Las respuestas usan JSON.\n- Las fechas usan formato ISO-8601.\n- Los montos se representan en la moneda indicada.\n\nPrueba los endpoints desde el explorador de APIs.',
        linkedApiIds: [firstApiId, secondApiId],
        updatedAt: now,
      },
    ],
    notes: [
      {
        id: 'demo-note-deploy',
        projectId,
        title: 'Checklist de despliegue',
        category: 'Operaciones',
        content: 'Verificar variables de entorno, revisar logs y validar los endpoints antes de desplegar.',
        pinned: true,
        updatedAt: now,
      },
    ],
    diagrams: [
      {
        id: 'demo-diagram-core',
        projectId,
        name: 'Arquitectura de pagos',
        description: 'Flujo de una aplicación cliente hacia el servicio de pagos.',
        nodes: [
          { id: 'demo-node-client', kind: 'client', label: 'Portal Web', subtitle: 'Angular', x: 60, y: 120 },
          { id: 'demo-node-api', kind: 'gateway', label: 'API REST', subtitle: 'HTTPS / JSON', x: 320, y: 120 },
          { id: 'demo-node-service', kind: 'service', label: 'Servicio de pagos', subtitle: 'Lógica de negocio', x: 580, y: 120 },
          { id: 'demo-node-db', kind: 'database', label: 'Base de datos', subtitle: 'Persistencia', x: 840, y: 120 },
        ],
        edges: [
          { id: 'demo-edge-client-api', from: 'demo-node-client', to: 'demo-node-api', label: 'HTTPS' },
          { id: 'demo-edge-api-service', from: 'demo-node-api', to: 'demo-node-service', label: 'REST' },
          { id: 'demo-edge-service-db', from: 'demo-node-service', to: 'demo-node-db', label: 'SQL' },
        ],
        updatedAt: now,
      },
    ],
    tasks: [
      {
        id: 'demo-task-docs',
        projectId,
        title: 'Documentar respuesta de transacciones',
        description: 'Agregar ejemplos de respuestas exitosas y errores.',
        column: 'todo',
        priority: 'Alta',
        assignee: 'Equipo Backend',
        dueDate: today,
        tag: 'Documentación',
        order: 0,
        updatedAt: now,
      },
      {
        id: 'demo-task-api',
        projectId,
        title: 'Validar endpoint de órdenes',
        description: 'Comprobar el formato JSON y los parámetros de consulta.',
        column: 'in_progress',
        priority: 'Media',
        assignee: 'QA',
        dueDate: today,
        tag: 'APIs',
        order: 0,
        updatedAt: now,
      },
      {
        id: 'demo-task-architecture',
        projectId,
        title: 'Revisar arquitectura de pagos',
        description: 'Confirmar los límites entre API y servicios.',
        column: 'review',
        priority: 'Baja',
        assignee: 'Arquitectura',
        dueDate: today,
        tag: 'Arquitectura',
        order: 0,
        updatedAt: now,
      },
    ],
    events: [
      {
        id: 'demo-event-api-review',
        projectId,
        title: 'Revisión de contrato API',
        date: today,
        startTime: '10:00',
        endTime: '11:00',
        eventType: 'Revisión API',
        attendeeEmail: '',
        notes: 'Revisar los campos de respuesta del endpoint de órdenes.',
        linkedApiId: firstApiId,
        updatedAt: now,
      },
    ],
    credentials: [
      {
        id: 'demo-credential-key',
        projectId,
        name: 'Clave de ejemplo',
        kind: 'API Key',
        environment: 'Desarrollo',
        usernameOrKey: 'X-API-Key',
        secretValue: 'valor-ficticio-no-utilizar',
        notes: 'Dato ficticio para mostrar la interfaz de la bóveda.',
        updatedAt: now,
      },
    ],
    activeProjectId: projectId,
  };
}
