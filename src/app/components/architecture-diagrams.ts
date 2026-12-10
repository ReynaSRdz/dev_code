import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import type {
  ArchitectureDiagram,
  DiagramEdge,
  DiagramNode,
  DiagramNodeKind,
} from '../models/workspace.model';
import { WorkspaceStore } from '../services/workspace';

@Component({
  selector: 'app-architecture-diagrams',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-4 min-h-[calc(100vh-11rem)]">
      <!-- Left sidebar: Diagrams & Component Palette -->
      <div class="xl:col-span-3 space-y-4">
        <div class="bg-white border border-slate-200 rounded-2xl p-4">
          <div class="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <h2 class="font-display text-sm font-semibold text-slate-900">Diagramas</h2>
            <button
              type="button"
              (click)="createDiagram()"
              class="py-1.5 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
            >
              <mat-icon class="text-[16px]">add</mat-icon>
              <span>Nuevo</span>
            </button>
          </div>

          <div class="mt-3 space-y-1 max-h-48 overflow-y-auto">
            @for (diag of store.diagrams(); track diag.id) {
              <button
                type="button"
                (click)="selectDiagram(diag)"
                class="w-full text-left p-2.5 rounded-xl text-xs transition-colors cursor-pointer"
                [class]="selectedId() === diag.id ? 'bg-blue-50 text-blue-900 font-medium' : 'hover:bg-slate-50 text-slate-700'"
              >
                <p class="truncate">{{ diag.name }}</p>
                <p class="text-[11px] text-slate-400 tabular-nums mt-0.5">
                  {{ diag.nodes.length }} nodos · {{ diag.edges.length }} conexiones
                </p>
              </button>
            } @empty {
              <p class="text-xs text-slate-500 py-4 text-center">Sin diagramas en este proyecto.</p>
            }
          </div>
        </div>

        @if (draft()) {
          <div class="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <h3 class="font-display text-xs font-semibold text-slate-900">Agregar componente</h3>
            <div class="grid grid-cols-2 gap-2">
              @for (item of nodePalette; track item.kind) {
                <button
                  type="button"
                  (click)="addNode(item.kind, item.defaultLabel, item.defaultSub)"
                  class="p-2 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/50 text-left transition-colors cursor-pointer"
                >
                  <div class="flex items-center gap-1.5 text-blue-700">
                    <mat-icon class="text-[16px]">{{ item.icon }}</mat-icon>
                    <span class="text-xs font-medium text-slate-800">{{ item.title }}</span>
                  </div>
                </button>
              }
            </div>

            @if (selectedNode(); as node) {
              <div class="pt-3 border-t border-slate-100 space-y-2">
                <div class="flex items-center justify-between">
                  <p class="text-xs font-semibold text-slate-900">Editar nodo</p>
                  <button
                    type="button"
                    (click)="deleteNode(node.id)"
                    class="text-xs text-red-600 hover:underline cursor-pointer"
                  >
                    Eliminar
                  </button>
                </div>
                <input
                  type="text"
                  [value]="node.label"
                  (input)="updateNodeField(node.id, 'label', asValue($event))"
                  placeholder="Nombre"
                  class="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                />
                <input
                  type="text"
                  [value]="node.subtitle"
                  (input)="updateNodeField(node.id, 'subtitle', asValue($event))"
                  placeholder="Tecnología / detalle"
                  class="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                />
              </div>
            }
          </div>
        }
      </div>

      <!-- Right Interactive Canvas -->
      <div class="xl:col-span-9 bg-white border border-slate-200 rounded-2xl p-4 flex flex-col">
        @if (draft(); as diag) {
          <!-- Toolbar -->
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div class="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                [value]="diag.name"
                (input)="updateDiagramField('name', asValue($event))"
                class="px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-semibold text-slate-900"
              />
              <input
                type="text"
                [value]="diag.description"
                (input)="updateDiagramField('description', asValue($event))"
                placeholder="Descripción de la arquitectura"
                class="px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600"
              />
            </div>

            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                (click)="toggleConnectMode()"
                class="py-1.5 px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                [class]="
                  connectMode()
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                "
              >
                <mat-icon class="text-[16px]">timeline</mat-icon>
                <span>{{ connectMode() ? (connectFromId() ? 'Elige destino...' : 'Elige origen...') : 'Conectar nodos' }}</span>
              </button>

              <button
                type="button"
                (click)="exportSvg(diag)"
                class="py-1.5 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center gap-1 cursor-pointer"
              >
                <mat-icon class="text-[16px]">download</mat-icon>
                <span>SVG</span>
              </button>

              <button
                type="button"
                (click)="saveDiagram()"
                class="py-1.5 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
              >
                <mat-icon class="text-[16px]">save</mat-icon>
                <span>Guardar</span>
              </button>

              <button
                type="button"
                (click)="deleteDiagram(diag.id)"
                class="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                aria-label="Eliminar diagrama"
              >
                <mat-icon class="text-[18px]">delete_outline</mat-icon>
              </button>
            </div>
          </div>

          @if (connectMode()) {
            <div class="mt-3 px-3 py-2 rounded-xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-2 text-xs text-blue-900">
              <span>
                @if (!connectFromId()) {
                  Haz clic en el nodo de origen y luego en el nodo de destino.
                } @else {
                  Origen seleccionado. Ahora haz clic en el nodo de destino.
                }
              </span>
              <div class="flex items-center gap-2">
                <label for="edge-label-input" class="font-medium">Etiqueta:</label>
                <input
                  id="edge-label-input"
                  type="text"
                  [value]="pendingEdgeLabel()"
                  (input)="pendingEdgeLabel.set(asValue($event))"
                  placeholder="HTTPS / SQL"
                  class="px-2 py-1 rounded-md border border-blue-300 bg-white text-xs w-32"
                />
              </div>
            </div>
          }

          <!-- Interactive Canvas Viewport -->
          <div
            class="mt-3 relative flex-1 min-h-[500px] rounded-xl border border-slate-200 overflow-auto bg-slate-50 select-none"
            style="background-image: radial-gradient(#cbd5e1 1px, transparent 1px); background-size: 20px 20px;"
            (pointermove)="onCanvasPointerMove($event)"
            (pointerup)="onCanvasPointerUp()"
            (pointerleave)="onCanvasPointerUp()"
          >
            <div class="relative w-[1100px] h-[560px]">
              <!-- SVG Edges Layer -->
              <svg class="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 1100 560">
                <defs>
                  <marker
                    id="arrow-blue"
                    viewBox="0 0 10 10"
                    refX="9"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563eb" />
                  </marker>
                </defs>
                @for (edge of edgeGeometry(); track edge.id) {
                  <g>
                    <line
                      [attr.x1]="edge.x1"
                      [attr.y1]="edge.y1"
                      [attr.x2]="edge.x2"
                      [attr.y2]="edge.y2"
                      stroke="#2563eb"
                      stroke-width="2"
                      marker-end="url(#arrow-blue)"
                    />
                    @if (edge.label) {
                      <rect
                        [attr.x]="edge.midX - 44"
                        [attr.y]="edge.midY - 11"
                        width="88"
                        height="20"
                        rx="6"
                        fill="#ffffff"
                        stroke="#bfdbfe"
                      />
                      <text
                        [attr.x]="edge.midX"
                        [attr.y]="edge.midY + 3"
                        text-anchor="middle"
                        fill="#1e3a8a"
                        font-size="10"
                        font-family="JetBrains Mono, monospace"
                      >
                        {{ edge.label }}
                      </text>
                    }
                  </g>
                }
              </svg>

              <!-- Draggable Architecture Nodes -->
              @for (node of diag.nodes; track node.id) {
                <div
                  role="button"
                  tabindex="0"
                  (pointerdown)="onNodePointerDown($event, node)"
                  (click)="onNodeClick(node)"
                  (keydown.enter)="onNodeClick(node)"
                  [style.left.px]="node.x"
                  [style.top.px]="node.y"
                  class="absolute w-[176px] rounded-xl bg-white border p-3 shadow-sm cursor-grab active:cursor-grabbing transition-shadow"
                  [class]="
                    selectedNodeId() === node.id || connectFromId() === node.id
                      ? 'border-blue-600 ring-2 ring-blue-200'
                      : 'border-slate-200 hover:border-blue-300'
                  "
                >
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-1.5 text-blue-700">
                      <mat-icon class="text-[16px]">{{ iconForKind(node.kind) }}</mat-icon>
                      <span class="text-[10px] font-mono uppercase tracking-wider text-blue-700">
                        {{ labelForKind(node.kind) }}
                      </span>
                    </div>
                  </div>
                  <p class="text-xs font-semibold text-slate-900 mt-1.5 truncate">{{ node.label }}</p>
                  <p class="text-[11px] text-slate-500 truncate mt-0.5">{{ node.subtitle }}</p>
                </div>
              }
            </div>
          </div>

          <!-- Connections list for easy cleanup -->
          @if (diag.edges.length > 0) {
            <div class="mt-3 flex flex-wrap items-center gap-2 text-xs">
              <span class="text-slate-500 font-medium">Conexiones:</span>
              @for (edge of diag.edges; track edge.id) {
                <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-mono text-[11px]">
                  <span>{{ nodeName(edge.from) }} → {{ nodeName(edge.to) }} ({{ edge.label }})</span>
                  <button
                    type="button"
                    (click)="deleteEdge(edge.id)"
                    class="text-slate-400 hover:text-red-600 cursor-pointer"
                    aria-label="Eliminar conexión"
                  >
                    <mat-icon class="text-[14px]">close</mat-icon>
                  </button>
                </span>
              }
            </div>
          }
        } @else {
          <div class="py-16 text-center text-slate-500">
            <mat-icon class="text-3xl text-slate-300">account_tree</mat-icon>
            <p class="text-sm mt-2">Crea un diagrama para modelar la arquitectura de este proyecto.</p>
          </div>
        }
      </div>
    </div>
  `,
})
export class ArchitectureDiagrams {
  readonly store = inject(WorkspaceStore);

  readonly selectedId = signal<string | null>(null);
  readonly draft = signal<ArchitectureDiagram | null>(null);
  readonly selectedNodeId = signal<string | null>(null);
  readonly connectMode = signal(false);
  readonly connectFromId = signal<string | null>(null);
  readonly pendingEdgeLabel = signal('HTTPS');

  private draggingNodeId: string | null = null;
  private dragOffsetX = 0;
  private dragOffsetY = 0;

  readonly nodePalette: {
    kind: DiagramNodeKind;
    title: string;
    icon: string;
    defaultLabel: string;
    defaultSub: string;
  }[] = [
    { kind: 'client', title: 'Cliente', icon: 'devices', defaultLabel: 'App Web / Móvil', defaultSub: 'Angular / SPA' },
    { kind: 'gateway', title: 'Gateway', icon: 'dns', defaultLabel: 'API Gateway', defaultSub: 'HTTPS + Auth' },
    { kind: 'service', title: 'Servicio', icon: 'memory', defaultLabel: 'Microservicio', defaultSub: 'Node / Express' },
    { kind: 'database', title: 'Base Datos', icon: 'storage', defaultLabel: 'Base de Datos', defaultSub: 'PostgreSQL' },
    { kind: 'cache', title: 'Caché/Cola', icon: 'bolt', defaultLabel: 'Cola / Caché', defaultSub: 'Redis' },
    { kind: 'external', title: 'Externo', icon: 'cloud', defaultLabel: 'API Externa', defaultSub: 'Webhook / REST' },
  ];

  readonly selectedNode = computed(() => {
    const diag = this.draft();
    const nid = this.selectedNodeId();
    if (!diag || !nid) return null;
    return diag.nodes.find((n) => n.id === nid) ?? null;
  });

  readonly edgeGeometry = computed(() => {
    const diag = this.draft();
    if (!diag) return [];
    const nodeW = 176;
    const nodeH = 74;
    return diag.edges
      .map((edge) => {
        const from = diag.nodes.find((n) => n.id === edge.from);
        const to = diag.nodes.find((n) => n.id === edge.to);
        if (!from || !to) return null;
        const x1 = from.x + nodeW / 2;
        const y1 = from.y + nodeH / 2;
        const x2 = to.x + nodeW / 2;
        const y2 = to.y + nodeH / 2;
        return {
          ...edge,
          x1,
          y1,
          x2,
          y2,
          midX: (x1 + x2) / 2,
          midY: (y1 + y2) / 2,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  });

  constructor() {
    effect(() => {
      const list = this.store.diagrams();
      const current = this.selectedId();
      if (list.length === 0) {
        this.selectedId.set(null);
        this.draft.set(null);
        return;
      }
      const found = list.find((d) => d.id === current) ?? list[0];
      if (found && found.id !== this.draft()?.id) {
        this.selectedId.set(found.id);
        this.draft.set(structuredClone(found));
      }
    });
  }

  asValue(ev: Event): string {
    return (ev.target as HTMLInputElement).value;
  }

  iconForKind(kind: DiagramNodeKind): string {
    return this.nodePalette.find((p) => p.kind === kind)?.icon ?? 'memory';
  }

  labelForKind(kind: DiagramNodeKind): string {
    return this.nodePalette.find((p) => p.kind === kind)?.title ?? kind;
  }

  nodeName(id: string): string {
    return this.draft()?.nodes.find((n) => n.id === id)?.label ?? id;
  }

  selectDiagram(diag: ArchitectureDiagram): void {
    this.selectedId.set(diag.id);
    this.draft.set(structuredClone(diag));
    this.selectedNodeId.set(null);
    this.connectMode.set(false);
    this.connectFromId.set(null);
  }

  async createDiagram(): Promise<void> {
    const project = this.store.activeProject();
    if (!project) return;
    const next: ArchitectureDiagram = {
      id: `diag_${Date.now()}`,
      projectId: project.id,
      name: 'Nuevo diagrama de arquitectura',
      description: 'Flujo de servicios e integraciones',
      nodes: [
        { id: 'n1', kind: 'client', label: 'Cliente Web', subtitle: 'HTTPS', x: 80, y: 180 },
        { id: 'n2', kind: 'service', label: 'Backend API', subtitle: 'REST', x: 360, y: 180 },
      ],
      edges: [{ id: 'e1', from: 'n1', to: 'n2', label: 'JSON' }],
      updatedAt: new Date().toISOString(),
    };
    await this.store.saveDiagrams([...this.store.diagrams(), next]);
    this.selectDiagram(next);
  }

  updateDiagramField(field: 'name' | 'description', val: string): void {
    this.draft.update((d) => (d ? { ...d, [field]: val } : null));
  }

  addNode(kind: DiagramNodeKind, label: string, subtitle: string): void {
    this.draft.update((d) => {
      if (!d) return null;
      const idx = d.nodes.length;
      const newNode: DiagramNode = {
        id: `n_${Date.now()}`,
        kind,
        label,
        subtitle,
        x: 60 + ((idx * 45) % 600),
        y: 60 + ((idx * 35) % 320),
      };
      this.selectedNodeId.set(newNode.id);
      return { ...d, nodes: [...d.nodes, newNode] };
    });
  }

  updateNodeField(id: string, field: 'label' | 'subtitle', val: string): void {
    this.draft.update((d) =>
      d
        ? {
            ...d,
            nodes: d.nodes.map((n) => (n.id === id ? { ...n, [field]: val } : n)),
          }
        : null,
    );
  }

  deleteNode(id: string): void {
    this.draft.update((d) =>
      d
        ? {
            ...d,
            nodes: d.nodes.filter((n) => n.id !== id),
            edges: d.edges.filter((e) => e.from !== id && e.to !== id),
          }
        : null,
    );
    if (this.selectedNodeId() === id) this.selectedNodeId.set(null);
  }

  toggleConnectMode(): void {
    this.connectMode.update((v) => !v);
    this.connectFromId.set(null);
  }

  onNodeClick(node: DiagramNode): void {
    this.selectedNodeId.set(node.id);
    if (!this.connectMode()) return;

    const fromId = this.connectFromId();
    if (!fromId) {
      this.connectFromId.set(node.id);
      return;
    }
    if (fromId === node.id) {
      this.connectFromId.set(null);
      return;
    }

    const newEdge: DiagramEdge = {
      id: `e_${Date.now()}`,
      from: fromId,
      to: node.id,
      label: this.pendingEdgeLabel().trim() || 'REST',
    };
    this.draft.update((d) => (d ? { ...d, edges: [...d.edges, newEdge] } : null));
    this.connectFromId.set(null);
    this.connectMode.set(false);
  }

  deleteEdge(edgeId: string): void {
    this.draft.update((d) =>
      d ? { ...d, edges: d.edges.filter((e) => e.id !== edgeId) } : null,
    );
  }

  onNodePointerDown(ev: PointerEvent, node: DiagramNode): void {
    if (this.connectMode()) return;
    ev.stopPropagation();
    this.draggingNodeId = node.id;
    this.selectedNodeId.set(node.id);
    const parentRect = (ev.currentTarget as HTMLElement).parentElement?.getBoundingClientRect();
    if (!parentRect) return;
    this.dragOffsetX = ev.clientX - parentRect.left - node.x;
    this.dragOffsetY = ev.clientY - parentRect.top - node.y;
  }

  onCanvasPointerMove(ev: PointerEvent): void {
    if (!this.draggingNodeId) return;
    const container = ev.currentTarget as HTMLElement;
    const inner = container.firstElementChild as HTMLElement | null;
    const rect = inner?.getBoundingClientRect() ?? container.getBoundingClientRect();
    const nextX = Math.max(12, Math.min(900, Math.round(ev.clientX - rect.left - this.dragOffsetX)));
    const nextY = Math.max(12, Math.min(470, Math.round(ev.clientY - rect.top - this.dragOffsetY)));

    const id = this.draggingNodeId;
    this.draft.update((d) =>
      d
        ? {
            ...d,
            nodes: d.nodes.map((n) => (n.id === id ? { ...n, x: nextX, y: nextY } : n)),
          }
        : null,
    );
  }

  onCanvasPointerUp(): void {
    this.draggingNodeId = null;
  }

  async saveDiagram(): Promise<void> {
    const diag = this.draft();
    if (!diag) return;
    const exists = this.store.diagrams().some((d) => d.id === diag.id);
    const next = exists
      ? this.store.diagrams().map((d) => (d.id === diag.id ? diag : d))
      : [...this.store.diagrams(), diag];
    await this.store.saveDiagrams(next);
    this.store.showNotice(`Diagrama "${diag.name}" guardado.`);
  }

  async deleteDiagram(id: string): Promise<void> {
    const next = this.store.diagrams().filter((d) => d.id !== id);
    await this.store.saveDiagrams(next);
    if (next.length > 0) {
      this.selectDiagram(next[0]);
    } else {
      this.selectedId.set(null);
      this.draft.set(null);
    }
    this.store.showNotice('Diagrama eliminado.');
  }

  exportSvg(diag: ArchitectureDiagram): void {
    const esc = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const lines = this.edgeGeometry()
      .map(
        (e) =>
          `<line x1="${e.x1}" y1="${e.y1}" x2="${e.x2}" y2="${e.y2}" stroke="#2563eb" stroke-width="2" />` +
          `<text x="${e.midX}" y="${e.midY - 6}" text-anchor="middle" font-size="11" fill="#1e3a8a" font-family="monospace">${esc(e.label)}</text>`,
      )
      .join('\n');
    const boxes = diag.nodes
      .map(
        (n) =>
          `<rect x="${n.x}" y="${n.y}" width="176" height="74" rx="10" fill="#ffffff" stroke="#cbd5e1" />` +
          `<text x="${n.x + 12}" y="${n.y + 24}" font-size="10" fill="#1d4ed8" font-family="monospace">${esc(this.labelForKind(n.kind))}</text>` +
          `<text x="${n.x + 12}" y="${n.y + 44}" font-size="13" font-weight="600" fill="#0f172a" font-family="sans-serif">${esc(n.label)}</text>` +
          `<text x="${n.x + 12}" y="${n.y + 62}" font-size="11" fill="#64748b" font-family="sans-serif">${esc(n.subtitle)}</text>`,
      )
      .join('\n');

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="560" viewBox="0 0 1100 560"><rect width="1100" height="560" fill="#f8fafc"/>${lines}${boxes}</svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${diag.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'arquitectura'}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
