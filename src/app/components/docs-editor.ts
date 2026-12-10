import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import type { ApiEndpoint, DocPage } from '../models/workspace.model';
import { WorkspaceStore } from '../services/workspace';

interface DocBlock {
  kind: 'h1' | 'h2' | 'h3' | 'list' | 'code' | 'p';
  text: string;
}

@Component({
  selector: 'app-docs-editor',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-4 min-h-[calc(100vh-11rem)]">
      <!-- Left sidebar: Documentation pages -->
      <div class="xl:col-span-3 bg-white border border-slate-200 rounded-2xl p-4 flex flex-col">
        <div class="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <h2 class="font-display text-sm font-semibold text-slate-900">Documentos</h2>
          <button
            type="button"
            (click)="createNewDoc()"
            class="py-1.5 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <mat-icon class="text-[16px]">add</mat-icon>
            <span>Nuevo</span>
          </button>
        </div>

        <div class="mt-3 space-y-1 flex-1 overflow-y-auto">
          @for (page of store.docs(); track page.id) {
            <button
              type="button"
              (click)="selectDoc(page)"
              class="w-full text-left p-2.5 rounded-xl transition-colors cursor-pointer"
              [class]="selectedId() === page.id ? 'bg-blue-50 text-blue-900' : 'hover:bg-slate-50 text-slate-700'"
            >
              <p class="text-xs font-medium truncate">{{ page.title }}</p>
              <p class="text-[11px] text-slate-400 truncate mt-0.5">{{ page.category }}</p>
            </button>
          } @empty {
            <div class="py-8 text-center">
              <p class="text-xs text-slate-500">Sin páginas de documentación.</p>
              <button
                type="button"
                (click)="createNewDoc()"
                class="mt-2 text-xs font-medium text-blue-600 hover:underline cursor-pointer"
              >
                Crear documento inicial
              </button>
            </div>
          }
        </div>
      </div>

      <!-- Main Editor & Preview -->
      <div class="xl:col-span-9 flex flex-col gap-4 min-w-0">
        @if (draft(); as doc) {
          <div class="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div class="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  [value]="doc.title"
                  (input)="updateField('title', asValue($event))"
                  placeholder="Título del documento"
                  class="sm:col-span-2 px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <input
                  type="text"
                  [value]="doc.category"
                  (input)="updateField('category', asValue($event))"
                  placeholder="Categoría"
                  class="px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div class="flex flex-wrap items-center gap-2 shrink-0">
                <div class="flex p-0.5 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    (click)="viewMode.set('split')"
                    class="px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer"
                    [class]="viewMode() === 'split' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'"
                  >
                    Dividido
                  </button>
                  <button
                    type="button"
                    (click)="viewMode.set('edit')"
                    class="px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer"
                    [class]="viewMode() === 'edit' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'"
                  >
                    Editor
                  </button>
                  <button
                    type="button"
                    (click)="viewMode.set('preview')"
                    class="px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer"
                    [class]="viewMode() === 'preview' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'"
                  >
                    Vista previa
                  </button>
                </div>

                <button
                  type="button"
                  (click)="showApiPicker.set(!showApiPicker())"
                  class="py-1.5 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <mat-icon class="text-[16px]">api</mat-icon>
                  <span>Insertar desde API</span>
                </button>

                <button
                  type="button"
                  (click)="exportMarkdown(doc)"
                  class="py-1.5 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <mat-icon class="text-[16px]">download</mat-icon>
                  <span>.MD</span>
                </button>

                <button
                  type="button"
                  (click)="saveCurrentDoc()"
                  class="py-1.5 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <mat-icon class="text-[16px]">save</mat-icon>
                  <span>Guardar</span>
                </button>

                <button
                  type="button"
                  (click)="deleteCurrentDoc(doc.id)"
                  class="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                  aria-label="Eliminar documento"
                >
                  <mat-icon class="text-[18px]">delete_outline</mat-icon>
                </button>
              </div>
            </div>

            <!-- Insert from Postman API picker drawer -->
            @if (showApiPicker()) {
              <div class="p-4 rounded-xl bg-blue-50/60 border border-blue-200 space-y-3">
                <div class="flex items-center justify-between">
                  <p class="text-xs font-semibold text-blue-900">
                    Selecciona un endpoint guardado en el Explorador de APIs para insertar su URL, encabezados, body y respuesta:
                  </p>
                  <button
                    type="button"
                    (click)="showApiPicker.set(false)"
                    class="text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    <mat-icon class="text-[18px]">close</mat-icon>
                  </button>
                </div>

                <div class="flex flex-wrap gap-3 text-xs text-slate-700">
                  <label class="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      [checked]="includeHeaders()"
                      (change)="includeHeaders.set(asChecked($event))"
                      class="rounded border-slate-300 text-blue-600"
                    />
                    <span>Encabezados</span>
                  </label>
                  <label class="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      [checked]="includeParams()"
                      (change)="includeParams.set(asChecked($event))"
                      class="rounded border-slate-300 text-blue-600"
                    />
                    <span>Parámetros</span>
                  </label>
                  <label class="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      [checked]="includeBody()"
                      (change)="includeBody.set(asChecked($event))"
                      class="rounded border-slate-300 text-blue-600"
                    />
                    <span>Body de solicitud</span>
                  </label>
                  <label class="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      [checked]="includeResponse()"
                      (change)="includeResponse.set(asChecked($event))"
                      class="rounded border-slate-300 text-blue-600"
                    />
                    <span>Respuesta capturada</span>
                  </label>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  @for (ep of store.apis(); track ep.id) {
                    <button
                      type="button"
                      (click)="insertApiIntoDoc(ep)"
                      class="p-2.5 rounded-xl bg-white border border-blue-200 hover:border-blue-500 text-left transition-colors cursor-pointer"
                    >
                      <div class="flex items-center gap-2">
                        <span class="font-mono text-[10px] font-semibold text-blue-700">{{ ep.method }}</span>
                        <span class="text-xs font-medium text-slate-900 truncate">{{ ep.name }}</span>
                      </div>
                      <p class="text-[11px] font-mono text-slate-500 truncate mt-1">{{ ep.url }}</p>
                    </button>
                  } @empty {
                    <p class="text-xs text-slate-500 col-span-full">
                      No hay endpoints guardados en este proyecto todavía. Crea uno en la sección Explorador de APIs.
                    </p>
                  }
                </div>
              </div>
            }
          </div>

          <!-- Split / Single Editor + Safe Structured Markdown Preview -->
          <div
            class="grid gap-4 flex-1"
            [class]="viewMode() === 'split' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'"
          >
            @if (viewMode() === 'edit' || viewMode() === 'split') {
              <div class="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col">
                <p class="text-xs font-medium text-slate-500 mb-2">Editor Markdown</p>
                <textarea
                  rows="20"
                  [value]="doc.content"
                  (input)="updateField('content', asValue($event))"
                  placeholder="# Título&#10;&#10;Escribe la documentación técnica o inserta endpoints desde API..."
                  class="flex-1 w-full p-3 rounded-xl border border-slate-200 bg-slate-50 font-mono text-xs leading-relaxed text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 resize-y"
                ></textarea>
              </div>
            }

            @if (viewMode() === 'preview' || viewMode() === 'split') {
              <div class="bg-white border border-slate-200 rounded-2xl p-6 overflow-y-auto max-h-[680px]">
                <p class="text-xs font-medium text-slate-400 mb-4 pb-2 border-b border-slate-100">
                  Vista previa de documentación
                </p>
                <div class="space-y-3">
                  @for (block of parsedBlocks(); track $index) {
                    @switch (block.kind) {
                      @case ('h1') {
                        <h1 class="font-display text-2xl font-semibold text-slate-900 pt-2">{{ block.text }}</h1>
                      }
                      @case ('h2') {
                        <h2 class="font-display text-lg font-semibold text-blue-900 pt-3 border-t border-slate-100">{{ block.text }}</h2>
                      }
                      @case ('h3') {
                        <h3 class="font-display text-sm font-semibold text-slate-800 pt-1">{{ block.text }}</h3>
                      }
                      @case ('list') {
                        <p class="text-sm text-slate-700 pl-4 relative">
                          <span class="absolute left-1 text-blue-600">•</span>
                          {{ block.text }}
                        </p>
                      }
                      @case ('code') {
                        <pre class="p-3.5 rounded-xl bg-slate-900 text-blue-50 font-mono text-xs overflow-x-auto whitespace-pre-wrap">{{ block.text }}</pre>
                      }
                      @default {
                        <p class="text-sm text-slate-700 leading-relaxed">{{ block.text }}</p>
                      }
                    }
                  }
                </div>
              </div>
            }
          </div>
        } @else {
          <div class="bg-white border border-slate-200 rounded-2xl p-10 text-center">
            <p class="text-sm text-slate-600">Crea una página de documentación para este proyecto.</p>
          </div>
        }
      </div>
    </div>
  `,
})
export class DocsEditor {
  readonly store = inject(WorkspaceStore);

  readonly selectedId = signal<string | null>(null);
  readonly draft = signal<DocPage | null>(null);
  readonly viewMode = signal<'split' | 'edit' | 'preview'>('split');
  readonly showApiPicker = signal(false);

  readonly includeHeaders = signal(true);
  readonly includeParams = signal(true);
  readonly includeBody = signal(true);
  readonly includeResponse = signal(true);

  readonly parsedBlocks = computed<DocBlock[]>(() => {
    const content = this.draft()?.content ?? '';
    return this.parseMarkdownBlocks(content);
  });

  constructor() {
    effect(() => {
      const list = this.store.docs();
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
    return (ev.target as HTMLInputElement | HTMLTextAreaElement).value;
  }

  asChecked(ev: Event): boolean {
    return (ev.target as HTMLInputElement).checked;
  }

  selectDoc(doc: DocPage): void {
    this.selectedId.set(doc.id);
    this.draft.set(structuredClone(doc));
  }

  async createNewDoc(): Promise<void> {
    const project = this.store.activeProject();
    if (!project) return;
    const next: DocPage = {
      id: `doc_${Date.now()}`,
      projectId: project.id,
      title: 'Nueva guía técnica',
      category: 'General',
      content: `# Nueva guía técnica\n\nDescribe la arquitectura, contratos o flujos de **${project.name}**.`,
      linkedApiIds: [],
      updatedAt: new Date().toISOString(),
    };
    await this.store.saveDocs([...this.store.docs(), next]);
    this.selectDoc(next);
  }

  updateField(field: 'title' | 'category' | 'content', val: string): void {
    this.draft.update((doc) => (doc ? { ...doc, [field]: val } : null));
  }

  async saveCurrentDoc(): Promise<void> {
    const doc = this.draft();
    if (!doc) return;
    const exists = this.store.docs().some((d) => d.id === doc.id);
    const next = exists
      ? this.store.docs().map((d) => (d.id === doc.id ? doc : d))
      : [...this.store.docs(), doc];
    await this.store.saveDocs(next);
    this.store.showNotice(`Documento "${doc.title}" guardado.`);
  }

  async deleteCurrentDoc(id: string): Promise<void> {
    const next = this.store.docs().filter((d) => d.id !== id);
    await this.store.saveDocs(next);
    if (next.length > 0) {
      this.selectDoc(next[0]);
    } else {
      this.selectedId.set(null);
      this.draft.set(null);
    }
    this.store.showNotice('Documento eliminado.');
  }

  insertApiIntoDoc(ep: ApiEndpoint): void {
    const doc = this.draft();
    if (!doc) return;

    const sections: string[] = [
      `## ${ep.method} ${ep.name}`,
      `- URL: ${ep.url}`,
    ];
    if (ep.description) {
      sections.push(`- Descripción: ${ep.description}`);
    }
    if (this.includeParams() && ep.params.some((p) => p.enabled && p.key.trim())) {
      const pLines = ep.params
        .filter((p) => p.enabled && p.key.trim())
        .map((p) => `- ${p.key}: ${p.value}`)
        .join('\n');
      sections.push(`### Parámetros de consulta\n${pLines}`);
    }
    if (this.includeHeaders() && ep.headers.some((h) => h.enabled && h.key.trim())) {
      const hLines = ep.headers
        .filter((h) => h.enabled && h.key.trim())
        .map((h) => `- ${h.key}: ${h.value}`)
        .join('\n');
      sections.push(`### Encabezados (Headers)\n${hLines}`);
    }
    if (this.includeBody() && ep.bodyType !== 'none' && ep.bodyContent.trim()) {
      sections.push(`### Cuerpo de solicitud (${ep.bodyType})\n\`\`\`json\n${ep.bodyContent}\n\`\`\``);
    }
    if (this.includeResponse() && ep.lastResponse) {
      sections.push(
        `### Respuesta (${ep.lastResponse.status} ${ep.lastResponse.statusText})\n\`\`\`json\n${ep.lastResponse.body.slice(0, 1500)}\n\`\`\``,
      );
    }

    const appended = `${doc.content.trim()}\n\n${sections.join('\n\n')}`;
    const linked = doc.linkedApiIds.includes(ep.id)
      ? doc.linkedApiIds
      : [...doc.linkedApiIds, ep.id];

    this.draft.set({ ...doc, content: appended, linkedApiIds: linked });
    this.showApiPicker.set(false);
    this.store.showNotice(`Detalles de "${ep.name}" insertados en el documento.`);
  }

  exportMarkdown(doc: DocPage): void {
    const blob = new Blob([doc.content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'documento'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  private parseMarkdownBlocks(raw: string): DocBlock[] {
    const lines = raw.split('\n');
    const blocks: DocBlock[] = [];
    let inCode = false;
    let codeBuf: string[] = [];

    for (const line of lines) {
      if (line.trim().startsWith('```')) {
        if (inCode) {
          blocks.push({ kind: 'code', text: codeBuf.join('\n') });
          codeBuf = [];
          inCode = false;
        } else {
          inCode = true;
        }
        continue;
      }

      if (inCode) {
        codeBuf.push(line);
        continue;
      }

      const trimmed = line.trim();
      if (!trimmed) continue;
      if (trimmed.startsWith('### ')) {
        blocks.push({ kind: 'h3', text: trimmed.slice(4) });
      } else if (trimmed.startsWith('## ')) {
        blocks.push({ kind: 'h2', text: trimmed.slice(3) });
      } else if (trimmed.startsWith('# ')) {
        blocks.push({ kind: 'h1', text: trimmed.slice(2) });
      } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        blocks.push({ kind: 'list', text: trimmed.slice(2) });
      } else {
        blocks.push({ kind: 'p', text: trimmed });
      }
    }

    if (inCode && codeBuf.length > 0) {
      blocks.push({ kind: 'code', text: codeBuf.join('\n') });
    }
    return blocks;
  }
}
