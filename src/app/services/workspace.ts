import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import type {
  AiChatMessage,
  ApiEndpoint,
  ApiResponseSnapshot,
  ArchitectureDiagram,
  AuthUser,
  CalendarEvent,
  CredentialItem,
  DocPage,
  HttpMethod,
  KanbanTask,
  ProjectNote,
  ProjectSummary,
  WorkspaceSection,
} from '../models/workspace.model';
import { createDemoWorkspace, type DemoWorkspace } from './demo-workspace';

const STORAGE_KEY = 'devcore-portfolio-demo-v1';

@Injectable({ providedIn: 'root' })
export class WorkspaceStore {
  private readonly platformId = inject(PLATFORM_ID);
  private demoData: DemoWorkspace | null = null;

  readonly user = signal<AuthUser | null>(null);
  readonly projects = signal<ProjectSummary[]>([]);
  readonly activeProjectId = signal<string | null>(null);
  readonly activeSection = signal<WorkspaceSection>('overview');

  readonly apis = signal<ApiEndpoint[]>([]);
  readonly docs = signal<DocPage[]>([]);
  readonly notes = signal<ProjectNote[]>([]);
  readonly diagrams = signal<ArchitectureDiagram[]>([]);
  readonly tasks = signal<KanbanTask[]>([]);
  readonly events = signal<CalendarEvent[]>([]);
  readonly credentials = signal<CredentialItem[]>([]);
  readonly aiMessagesByProject = signal<Record<string, AiChatMessage[]>>({});

  readonly isLoadingWorkspace = signal(false);
  readonly isSyncing = signal(false);
  readonly statusNotice = signal<{ type: 'ok' | 'error'; text: string } | null>(null);

  readonly activeProject = computed(() => {
    const id = this.activeProjectId();
    return this.projects().find((project) => project.id === id) ?? null;
  });

  readonly activeAiMessages = computed(() => {
    const id = this.activeProjectId();
    return id ? this.aiMessagesByProject()[id] ?? [] : [];
  });

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      const saved = this.readDemo();
      if (saved) this.applyDemo(saved);
    }
  }

  showNotice(text: string, type: 'ok' | 'error' = 'ok'): void {
    this.statusNotice.set({ type, text });
    setTimeout(() => {
      if (this.statusNotice()?.text === text) this.statusNotice.set(null);
    }, 3500);
  }

  startDemo(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const demo = this.readDemo() ?? createDemoWorkspace();
    this.applyDemo(demo);
    this.persistDemo();
    this.showNotice('Demo iniciada. Los cambios se guardan en este navegador.');
  }

  logout(): void {
    this.user.set(null);
    this.projects.set([]);
    this.activeProjectId.set(null);
    this.clearActiveBundle();
    this.aiMessagesByProject.set({});
    this.activeSection.set('overview');
  }

  private clearActiveBundle(): void {
    this.apis.set([]);
    this.docs.set([]);
    this.notes.set([]);
    this.diagrams.set([]);
    this.tasks.set([]);
    this.events.set([]);
    this.credentials.set([]);
  }

  private applyDemo(demo: DemoWorkspace): void {
    this.demoData = demo;
    this.user.set(demo.user);
    this.projects.set(demo.projects);
    this.aiMessagesByProject.set(demo.aiMessagesByProject ?? {});
    this.activeSection.set('overview');
    const projectId = demo.projects.some((project) => project.id === demo.activeProjectId)
      ? demo.activeProjectId
      : demo.projects[0]?.id ?? null;
    if (projectId) {
      this.setActiveProjectData(projectId, demo);
    } else {
      this.activeProjectId.set(null);
      this.clearActiveBundle();
    }
  }

  private setActiveProjectData(projectId: string, demo?: DemoWorkspace): void {
    const source = demo ?? this.demoData ?? createDemoWorkspace();
    this.activeProjectId.set(projectId);
    this.apis.set(source.apis.filter((item) => item.projectId === projectId));
    this.docs.set(source.docs.filter((item) => item.projectId === projectId));
    this.notes.set(source.notes.filter((item) => item.projectId === projectId));
    this.diagrams.set(source.diagrams.filter((item) => item.projectId === projectId));
    this.tasks.set(source.tasks.filter((item) => item.projectId === projectId));
    this.events.set(source.events.filter((item) => item.projectId === projectId));
    this.credentials.set(source.credentials.filter((item) => item.projectId === projectId));
  }

  private currentDemo(): DemoWorkspace {
    const source = this.demoData ?? createDemoWorkspace();
    return {
      ...source,
      user: this.user() ?? source.user,
      projects: this.projects(),
      activeProjectId: this.activeProjectId() ?? '',
      aiMessagesByProject: this.aiMessagesByProject(),
    };
  }

  private readDemo(): DemoWorkspace | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      if (!this.isDemoWorkspace(parsed)) {
        this.showNotice('No se pudieron leer los datos guardados; inicia una demo nueva.', 'error');
        return null;
      }
      return parsed;
    } catch {
      this.showNotice('No se pudieron leer los datos guardados en este navegador.', 'error');
      return null;
    }
  }

  private isDemoWorkspace(value: unknown): value is DemoWorkspace {
    if (!value || typeof value !== 'object') return false;
    const demo = value as Partial<DemoWorkspace>;
    return (
      !!demo.user &&
      Array.isArray(demo.projects) &&
      Array.isArray(demo.apis) &&
      Array.isArray(demo.docs) &&
      Array.isArray(demo.notes) &&
      Array.isArray(demo.diagrams) &&
      Array.isArray(demo.tasks) &&
      Array.isArray(demo.events) &&
      Array.isArray(demo.credentials) &&
      typeof demo.activeProjectId === 'string'
    );
  }

  private persistDemo(): void {
    if (!isPlatformBrowser(this.platformId) || !this.user()) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.currentDemo()));
    } catch {
      this.showNotice('No se pudieron guardar los cambios en este navegador.', 'error');
    }
  }

  async loadProjects(): Promise<void> {
    const projectId = this.activeProjectId();
    if (projectId) this.setActiveProjectData(projectId);
  }

  async selectProject(projectId: string): Promise<void> {
    if (!this.projects().some((project) => project.id === projectId)) {
      throw new Error('El proyecto seleccionado no existe en esta demo.');
    }
    this.isLoadingWorkspace.set(true);
    try {
      this.setActiveProjectData(projectId);
      this.persistDemo();
    } finally {
      this.isLoadingWorkspace.set(false);
    }
  }

  async createProject(payload: {
    name: string;
    code: string;
    description: string;
    environment: 'Desarrollo' | 'Staging' | 'Producción';
    baseUrl: string;
  }): Promise<ProjectSummary> {
    const now = new Date().toISOString();
    const project: ProjectSummary = {
      ...payload,
      id: `project_${crypto.randomUUID()}`,
      userId: this.user()?.id ?? 'demo-user',
      createdAt: now,
      updatedAt: now,
    };
    this.projects.update((projects) => [project, ...projects]);
    this.addProjectToDemo(project.id);
    this.activeSection.set('overview');
    this.showNotice(`Proyecto "${project.name}" creado en la demo.`);
    return project;
  }

  async updateProject(
    projectId: string,
    patch: Partial<Pick<ProjectSummary, 'name' | 'code' | 'description' | 'environment' | 'baseUrl'>>,
  ): Promise<void> {
    const updatedAt = new Date().toISOString();
    this.projects.update((projects) =>
      projects.map((project) =>
        project.id === projectId ? { ...project, ...patch, updatedAt } : project,
      ),
    );
    if (this.demoData) this.demoData.projects = this.projects();
    this.persistDemo();
    this.showNotice('Configuración del proyecto actualizada en esta demo.');
  }

  async deleteProject(projectId: string): Promise<void> {
    this.projects.update((projects) => projects.filter((project) => project.id !== projectId));
    const demo = this.currentDemo();
    demo.apis = demo.apis.filter((item) => item.projectId !== projectId);
    demo.docs = demo.docs.filter((item) => item.projectId !== projectId);
    demo.notes = demo.notes.filter((item) => item.projectId !== projectId);
    demo.diagrams = demo.diagrams.filter((item) => item.projectId !== projectId);
    demo.tasks = demo.tasks.filter((item) => item.projectId !== projectId);
    demo.events = demo.events.filter((item) => item.projectId !== projectId);
    demo.credentials = demo.credentials.filter((item) => item.projectId !== projectId);
    delete demo.aiMessagesByProject?.[projectId];
    this.demoData = demo;

    const nextProject = this.projects()[0];
    if (nextProject) {
      this.setActiveProjectData(nextProject.id, demo);
    } else {
      this.activeProjectId.set(null);
      this.clearActiveBundle();
    }
    this.aiMessagesByProject.set(demo.aiMessagesByProject ?? {});
    this.persistDemo();
    this.showNotice('Proyecto eliminado de esta demo.');
  }

  private addProjectToDemo(projectId: string): void {
    this.activeProjectId.set(projectId);
    this.clearActiveBundle();
    if (this.demoData) {
      this.demoData.projects = this.projects();
      this.demoData.activeProjectId = projectId;
    }
    this.persistDemo();
  }

  private saveCollection<T extends { projectId: string }>(allItems: T[], items: T[]): T[] {
    const projectId = this.activeProjectId();
    if (!projectId) return allItems;
    return [...allItems.filter((item) => item.projectId !== projectId), ...items];
  }

  private persistSnapshot(demo: DemoWorkspace): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(demo));
    } catch {
      this.showNotice('No se pudieron guardar los cambios en este navegador.', 'error');
    }
  }

  async saveApis(items: ApiEndpoint[]): Promise<void> {
    this.apis.set(items);
    if (this.demoData) this.demoData.apis = this.saveCollection(this.demoData.apis, items);
    this.persistDemo();
  }

  async saveDocs(items: DocPage[]): Promise<void> {
    this.docs.set(items);
    if (this.demoData) this.demoData.docs = this.saveCollection(this.demoData.docs, items);
    this.persistDemo();
  }

  async saveNotes(items: ProjectNote[]): Promise<void> {
    this.notes.set(items);
    if (this.demoData) this.demoData.notes = this.saveCollection(this.demoData.notes, items);
    this.persistDemo();
  }

  async saveDiagrams(items: ArchitectureDiagram[]): Promise<void> {
    this.diagrams.set(items);
    if (this.demoData) this.demoData.diagrams = this.saveCollection(this.demoData.diagrams, items);
    this.persistDemo();
  }

  async saveTasks(items: KanbanTask[]): Promise<void> {
    this.tasks.set(items);
    if (this.demoData) this.demoData.tasks = this.saveCollection(this.demoData.tasks, items);
    this.persistDemo();
  }

  async saveEvents(items: CalendarEvent[]): Promise<void> {
    this.events.set(items);
    if (this.demoData) this.demoData.events = this.saveCollection(this.demoData.events, items);
    this.persistDemo();
  }

  async saveCredentials(items: CredentialItem[]): Promise<void> {
    this.credentials.set(items);
    if (this.demoData) this.demoData.credentials = this.saveCollection(this.demoData.credentials, items);
    this.persistDemo();
  }

  async executeApiRequest(payload: {
    method: HttpMethod;
    url: string;
    headers: Record<string, string>;
    body?: string;
  }): Promise<ApiResponseSnapshot> {
    const startedAt = performance.now();
    let response: Response;
    try {
      response = await fetch(payload.url, {
        method: payload.method,
        headers: payload.headers,
        body: payload.method === 'GET' || payload.method === 'DELETE' ? undefined : payload.body,
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Error de red desconocido.';
      throw new Error(`La petición directa falló. El servidor puede bloquear CORS. ${detail}`);
    }
    const body = await response.text();
    const responseHeaders: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      responseHeaders[key] = value;
    });
    return {
      status: response.status,
      statusText: response.statusText,
      durationMs: Math.round(performance.now() - startedAt),
      sizeBytes: new TextEncoder().encode(body).length,
      headers: responseHeaders,
      body,
      capturedAt: new Date().toISOString(),
    };
  }

  async sendAiChat(message: string): Promise<string> {
    const projectId = this.activeProjectId();
    if (!projectId) throw new Error('Selecciona un proyecto antes de consultar al asistente.');

    const now = new Date().toISOString();
    const history = this.aiMessagesByProject()[projectId] ?? [];
    const userMessage: AiChatMessage = {
      id: `msg_${crypto.randomUUID()}`,
      role: 'user',
      content: message,
      timestamp: now,
    };
    const reply =
      'Este chat está en modo demostración y no está conectado a un servicio de IA. ' +
      'La integración real se puede añadir cuando conectes el backend.';
    this.aiMessagesByProject.update((current) => ({
      ...current,
      [projectId]: [
        ...history,
        userMessage,
        {
          id: `msg_${crypto.randomUUID()}`,
          role: 'assistant',
          content: reply,
          timestamp: new Date().toISOString(),
        },
      ],
    }));
    this.persistDemo();
    return reply;
  }

  clearAiChat(): void {
    const projectId = this.activeProjectId();
    if (!projectId) return;
    this.aiMessagesByProject.update((messages) => ({ ...messages, [projectId]: [] }));
    this.persistDemo();
  }
}
