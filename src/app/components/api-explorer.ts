import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import type {
  ApiEndpoint,
  ApiResponseSnapshot,
  HttpMethod,
  KeyValuePair,
} from '../models/workspace.model';
import { WorkspaceStore } from '../services/workspace';

@Component({
  selector: 'app-api-explorer',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-4 min-h-[calc(100vh-11rem)]">
      <!-- Left collection list -->
      <div class="xl:col-span-3 bg-white border border-slate-200 rounded-2xl p-4 flex flex-col">
        <div class="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <h2 class="font-display text-sm font-semibold text-slate-900">Colección de APIs</h2>
          <button
            type="button"
            (click)="createNewEndpoint()"
            class="py-1.5 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <mat-icon class="text-[16px]">add</mat-icon>
            <span>Nueva</span>
          </button>
        </div>

        <div class="mt-3 relative">
          <mat-icon class="text-slate-400 text-[18px] absolute left-2.5 top-1/2 -translate-y-1/2">search</mat-icon>
          <input
            type="text"
            [value]="searchTerm()"
            (input)="searchTerm.set(asValue($event))"
            placeholder="Filtrar endpoint..."
            class="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div class="mt-3 space-y-1 flex-1 overflow-y-auto max-h-[520px]">
          @for (ep of filteredApis(); track ep.id) {
            <button
              type="button"
              (click)="selectEndpoint(ep)"
              class="w-full text-left p-2.5 rounded-xl transition-colors flex items-start gap-2.5 cursor-pointer"
              [class]="selectedId() === ep.id ? 'bg-blue-50 text-blue-900' : 'hover:bg-slate-50 text-slate-700'"
            >
              <span
                class="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 mt-0.5"
                [class]="methodBadgeClass(ep.method)"
              >
                {{ ep.method }}
              </span>
              <div class="min-w-0 flex-1">
                <p class="text-xs font-medium truncate">{{ ep.name }}</p>
                <p class="text-[11px] text-slate-400 font-mono truncate">{{ ep.folder || 'General' }}</p>
              </div>
            </button>
          } @empty {
            <div class="py-8 text-center">
              <p class="text-xs text-slate-500">Sin endpoints guardados.</p>
              <button
                type="button"
                (click)="createNewEndpoint()"
                class="mt-2 text-xs font-medium text-blue-600 hover:underline cursor-pointer"
              >
                Crear primera consulta
              </button>
            </div>
          }
        </div>
      </div>

      <!-- Right Postman-style Workbench -->
      <div class="xl:col-span-9 flex flex-col gap-4 min-w-0">
        @if (draft(); as ep) {
          <!-- Endpoint metadata & URL request bar -->
          <div class="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  [value]="ep.name"
                  (input)="updateDraftField('name', asValue($event))"
                  placeholder="Nombre del endpoint"
                  class="sm:col-span-2 px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <input
                  type="text"
                  [value]="ep.folder"
                  (input)="updateDraftField('folder', asValue($event))"
                  placeholder="Carpeta (ej. Usuarios)"
                  class="px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  (click)="saveCurrentEndpoint()"
                  class="py-1.5 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <mat-icon class="text-[16px]">save</mat-icon>
                  <span>Guardar</span>
                </button>
                <button
                  type="button"
                  (click)="sendToDocs()"
                  class="py-1.5 px-3 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-xs font-medium text-blue-700 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <mat-icon class="text-[16px]">post_add</mat-icon>
                  <span>Insertar en Docs</span>
                </button>
                <button
                  type="button"
                  (click)="deleteCurrentEndpoint(ep.id)"
                  class="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                  aria-label="Eliminar endpoint"
                >
                  <mat-icon class="text-[18px]">delete_outline</mat-icon>
                </button>
              </div>
            </div>

            <!-- URL + Method + Send -->
            <div class="flex flex-col sm:flex-row gap-2">
              <select
                [value]="ep.method"
                (change)="updateDraftMethod(asValue($event))"
                class="sm:w-32 px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 font-mono text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="GET">GET</option>
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
                <option value="PATCH">PATCH</option>
                <option value="DELETE">DELETE</option>
              </select>

              <input
                type="url"
                [value]="ep.url"
                (input)="updateDraftField('url', asValue($event))"
                placeholder="https://api.ejemplo.com/v1/recurso"
                class="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />

              <button
                type="button"
                (click)="sendRequest()"
                [disabled]="isSending()"
                class="py-2.5 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <mat-icon class="text-[18px]">send</mat-icon>
                <span>{{ isSending() ? 'Enviando...' : 'Enviar' }}</span>
              </button>
            </div>

            <input
              type="text"
              [value]="ep.description"
              (input)="updateDraftField('description', asValue($event))"
              placeholder="Descripción breve del endpoint (aparecerá en la documentación)..."
              class="w-full px-3 py-1.5 rounded-lg border border-slate-100 bg-slate-50 text-xs text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <!-- Request Configuration Tabs -->
          <div class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div class="flex items-center justify-between border-b border-slate-200 px-4 bg-slate-50/70 overflow-x-auto">
              <div class="flex items-center gap-1 py-2">
                <button
                  type="button"
                  (click)="reqTab.set('params')"
                  class="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer"
                  [class]="reqTab() === 'params' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'"
                >
                  Parámetros ({{ ep.params.length }})
                </button>
                <button
                  type="button"
                  (click)="reqTab.set('headers')"
                  class="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer"
                  [class]="reqTab() === 'headers' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'"
                >
                  Encabezados ({{ ep.headers.length }})
                </button>
                <button
                  type="button"
                  (click)="reqTab.set('auth')"
                  class="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer"
                  [class]="reqTab() === 'auth' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'"
                >
                  Autorización
                </button>
                <button
                  type="button"
                  (click)="reqTab.set('body')"
                  class="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer"
                  [class]="reqTab() === 'body' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'"
                >
                  Body ({{ ep.bodyType }})
                </button>
              </div>
              <span class="text-[11px] text-slate-400 font-mono hidden sm:inline">Preview URL: {{ fullPreviewUrl() }}</span>
            </div>

            <div class="p-4">
              @if (reqTab() === 'params') {
                <div class="space-y-2">
                  @for (row of ep.params; track row.id) {
                    <div class="flex items-center gap-2">
                      <input
                        type="checkbox"
                        [checked]="row.enabled"
                        (change)="togglePair('params', row.id, asChecked($event))"
                        class="rounded border-slate-300 text-blue-600"
                      />
                      <input
                        type="text"
                        [value]="row.key"
                        (input)="updatePair('params', row.id, 'key', asValue($event))"
                        placeholder="Clave"
                        class="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono text-xs"
                      />
                      <input
                        type="text"
                        [value]="row.value"
                        (input)="updatePair('params', row.id, 'value', asValue($event))"
                        placeholder="Valor"
                        class="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono text-xs"
                      />
                      <button
                        type="button"
                        (click)="removePair('params', row.id)"
                        class="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <mat-icon class="text-[18px]">close</mat-icon>
                      </button>
                    </div>
                  }
                  <button
                    type="button"
                    (click)="addPair('params')"
                    class="mt-1 py-1.5 px-3 rounded-lg border border-dashed border-slate-300 text-xs font-medium text-slate-600 hover:text-blue-700 hover:border-blue-300 flex items-center gap-1 cursor-pointer"
                  >
                    <mat-icon class="text-[16px]">add</mat-icon>
                    <span>Agregar parámetro</span>
                  </button>
                </div>
              }

              @if (reqTab() === 'headers') {
                <div class="space-y-2">
                  @for (row of ep.headers; track row.id) {
                    <div class="flex items-center gap-2">
                      <input
                        type="checkbox"
                        [checked]="row.enabled"
                        (change)="togglePair('headers', row.id, asChecked($event))"
                        class="rounded border-slate-300 text-blue-600"
                      />
                      <input
                        type="text"
                        [value]="row.key"
                        (input)="updatePair('headers', row.id, 'key', asValue($event))"
                        placeholder="Header (ej. Content-Type)"
                        class="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono text-xs"
                      />
                      <input
                        type="text"
                        [value]="row.value"
                        (input)="updatePair('headers', row.id, 'value', asValue($event))"
                        placeholder="Valor"
                        class="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono text-xs"
                      />
                      <button
                        type="button"
                        (click)="removePair('headers', row.id)"
                        class="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <mat-icon class="text-[18px]">close</mat-icon>
                      </button>
                    </div>
                  }
                  <button
                    type="button"
                    (click)="addPair('headers')"
                    class="mt-1 py-1.5 px-3 rounded-lg border border-dashed border-slate-300 text-xs font-medium text-slate-600 hover:text-blue-700 hover:border-blue-300 flex items-center gap-1 cursor-pointer"
                  >
                    <mat-icon class="text-[16px]">add</mat-icon>
                    <span>Agregar encabezado</span>
                  </button>
                </div>
              }

              @if (reqTab() === 'auth') {
                <div class="space-y-4">
                  <div class="flex flex-wrap items-center gap-3">
                    <label for="api-auth-type" class="text-xs font-medium text-slate-700">Tipo de autenticación:</label>
                    <select
                      id="api-auth-type"
                      [value]="ep.auth.type"
                      (change)="updateAuthType(asValue($event))"
                      class="px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                    >
                      <option value="none">Sin autenticación</option>
                      <option value="bearer">Bearer Token</option>
                      <option value="apikey">API Key (Header)</option>
                      <option value="basic">Basic Auth</option>
                    </select>

                    @if (store.credentials().length > 0 && ep.auth.type !== 'none') {
                      <select
                        aria-label="Seleccionar credencial de la bóveda"
                        (change)="applyVaultCredential(asValue($event))"
                        class="px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-xs text-blue-800"
                      >
                        <option value="">Usar credencial de la bóveda...</option>
                        @for (cred of store.credentials(); track cred.id) {
                          <option [value]="cred.id">{{ cred.name }} ({{ cred.environment }})</option>
                        }
                      </select>
                    }
                  </div>

                  @if (ep.auth.type === 'bearer') {
                    <div>
                      <label for="api-auth-bearer" class="block text-xs text-slate-600 mb-1">Token Bearer</label>
                      <input
                        id="api-auth-bearer"
                        type="text"
                        [value]="ep.auth.token ?? ''"
                        (input)="updateAuthField('token', asValue($event))"
                        placeholder="eyJhbGciOi..."
                        class="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono text-xs"
                      />
                    </div>
                  }
                  @if (ep.auth.type === 'apikey') {
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label for="api-auth-key-name" class="block text-xs text-slate-600 mb-1">Nombre del Header</label>
                        <input
                          id="api-auth-key-name"
                          type="text"
                          [value]="ep.auth.headerName ?? 'X-API-Key'"
                          (input)="updateAuthField('headerName', asValue($event))"
                          class="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label for="api-auth-key-val" class="block text-xs text-slate-600 mb-1">Valor de API Key</label>
                        <input
                          id="api-auth-key-val"
                          type="text"
                          [value]="ep.auth.headerValue ?? ''"
                          (input)="updateAuthField('headerValue', asValue($event))"
                          class="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono text-xs"
                        />
                      </div>
                    </div>
                  }
                  @if (ep.auth.type === 'basic') {
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label for="api-auth-user" class="block text-xs text-slate-600 mb-1">Usuario</label>
                        <input
                          id="api-auth-user"
                          type="text"
                          [value]="ep.auth.username ?? ''"
                          (input)="updateAuthField('username', asValue($event))"
                          class="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label for="api-auth-pass" class="block text-xs text-slate-600 mb-1">Contraseña</label>
                        <input
                          id="api-auth-pass"
                          type="password"
                          [value]="ep.auth.password ?? ''"
                          (input)="updateAuthField('password', asValue($event))"
                          class="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono text-xs"
                        />
                      </div>
                    </div>
                  }
                </div>
              }

              @if (reqTab() === 'body') {
                <div class="space-y-3">
                  <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2">
                      <button
                        type="button"
                        (click)="updateBodyType('none')"
                        class="px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer"
                        [class]="ep.bodyType === 'none' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'"
                      >
                        none
                      </button>
                      <button
                        type="button"
                        (click)="updateBodyType('json')"
                        class="px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer"
                        [class]="ep.bodyType === 'json' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'"
                      >
                        JSON
                      </button>
                      <button
                        type="button"
                        (click)="updateBodyType('form')"
                        class="px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer"
                        [class]="ep.bodyType === 'form' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'"
                      >
                        x-www-form-urlencoded
                      </button>
                    </div>
                    @if (ep.bodyType === 'json') {
                      <button
                        type="button"
                        (click)="prettifyBodyJson()"
                        class="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                      >
                        Formatear JSON
                      </button>
                    }
                  </div>

                  @if (ep.bodyType !== 'none') {
                    <textarea
                      rows="7"
                      [value]="ep.bodyContent"
                      (input)="updateDraftField('bodyContent', asValue($event))"
                      placeholder='{"clave": "valor"}'
                      class="w-full p-3 rounded-xl border border-slate-200 bg-slate-900 text-slate-100 font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600"
                    ></textarea>
                  } @else {
                    <p class="text-xs text-slate-500 py-4 text-center">Esta consulta no envía cuerpo (Body).</p>
                  }
                </div>
              }
            </div>
          </div>

          <!-- Response Pane -->
          <div class="bg-white border border-slate-200 rounded-2xl overflow-hidden flex-1 flex flex-col">
            <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-200 bg-slate-50/70">
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  (click)="resTab.set('body')"
                  class="px-3 py-1 rounded-lg text-xs font-medium cursor-pointer"
                  [class]="resTab() === 'body' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'"
                >
                  Respuesta Body
                </button>
                <button
                  type="button"
                  (click)="resTab.set('headers')"
                  class="px-3 py-1 rounded-lg text-xs font-medium cursor-pointer"
                  [class]="resTab() === 'headers' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'"
                >
                  Headers ({{ responseHeaderEntries().length }})
                </button>
              </div>

              @if (ep.lastResponse; as resp) {
                <div class="flex items-center gap-3 text-xs tabular-nums">
                  <span
                    class="font-mono font-semibold"
                    [class]="resp.status >= 200 && resp.status < 300 ? 'text-emerald-700' : 'text-red-700'"
                  >
                    {{ resp.status }} {{ resp.statusText }}
                  </span>
                  <span class="text-slate-400">·</span>
                  <span class="text-slate-600 font-mono">{{ resp.durationMs }} ms</span>
                  <span class="text-slate-400">·</span>
                  <span class="text-slate-600 font-mono">{{ formatBytes(resp.sizeBytes) }}</span>
                  <button
                    type="button"
                    (click)="copyResponseBody(resp.body)"
                    class="p-1 text-slate-500 hover:text-blue-700 cursor-pointer"
                    aria-label="Copiar respuesta"
                  >
                    <mat-icon class="text-[16px]">content_copy</mat-icon>
                  </button>
                </div>
              }
            </div>

            <div class="p-4 flex-1">
              @if (requestError()) {
                <div class="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                  <mat-icon class="text-red-600 text-[18px] shrink-0">error_outline</mat-icon>
                  <span>{{ requestError() }}</span>
                </div>
              } @else if (ep.lastResponse; as resp) {
                @if (resTab() === 'body') {
                  <pre class="p-4 rounded-xl bg-slate-900 text-blue-50 font-mono text-xs leading-relaxed overflow-auto max-h-80 whitespace-pre-wrap break-words">{{ resp.body || '(Respuesta vacía)' }}</pre>
                } @else {
                  <div class="overflow-x-auto">
                    <table class="w-full text-left text-xs">
                      <thead>
                        <tr class="border-b border-slate-200 text-slate-500">
                          <th class="py-2 pr-4 font-medium">Encabezado</th>
                          <th class="py-2 font-medium">Valor</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-slate-100 font-mono">
                        @for (entry of responseHeaderEntries(); track entry[0]) {
                          <tr>
                            <td class="py-2 pr-4 text-slate-700">{{ entry[0] }}</td>
                            <td class="py-2 text-slate-500 break-all">{{ entry[1] }}</td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                }
              } @else {
                <div class="py-10 text-center text-slate-400">
                  <mat-icon class="text-3xl">http</mat-icon>
                  <p class="text-xs text-slate-500 mt-2">
                    Presiona <strong>Enviar</strong> para ejecutar la consulta y capturar encabezados y cuerpo de respuesta.
                  </p>
                </div>
              }
            </div>
          </div>
        } @else {
          <div class="bg-white border border-slate-200 rounded-2xl p-10 text-center">
            <p class="text-sm text-slate-600">Selecciona un endpoint o crea uno nuevo para comenzar.</p>
          </div>
        }
      </div>
    </div>
  `,
})
export class ApiExplorer {
  readonly store = inject(WorkspaceStore);

  readonly searchTerm = signal('');
  readonly selectedId = signal<string | null>(null);
  readonly draft = signal<ApiEndpoint | null>(null);
  readonly reqTab = signal<'params' | 'headers' | 'auth' | 'body'>('params');
  readonly resTab = signal<'body' | 'headers'>('body');
  readonly isSending = signal(false);
  readonly requestError = signal<string | null>(null);

  readonly filteredApis = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const list = this.store.apis();
    if (!term) return list;
    return list.filter(
      (a) =>
        a.name.toLowerCase().includes(term) ||
        a.url.toLowerCase().includes(term) ||
        a.folder.toLowerCase().includes(term),
    );
  });

  readonly fullPreviewUrl = computed(() => {
    const ep = this.draft();
    if (!ep) return '';
    return this.buildFinalUrl(ep.url, ep.params);
  });

  readonly responseHeaderEntries = computed(() => {
    const resp = this.draft()?.lastResponse;
    if (!resp) return [];
    return Object.entries(resp.headers);
  });

  constructor() {
    effect(() => {
      const list = this.store.apis();
      const current = this.selectedId();
      if (list.length === 0) {
        this.selectedId.set(null);
        this.draft.set(null);
        return;
      }
      const found = list.find((a) => a.id === current) ?? list[0];
      if (found && found.id !== this.draft()?.id) {
        this.selectedId.set(found.id);
        this.draft.set(structuredClone(found));
      }
    });
  }

  asValue(ev: Event): string {
    return (ev.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value;
  }

  asChecked(ev: Event): boolean {
    return (ev.target as HTMLInputElement).checked;
  }

  methodBadgeClass(method: HttpMethod): string {
    switch (method) {
      case 'GET':
        return 'bg-emerald-50 text-emerald-700';
      case 'POST':
        return 'bg-blue-50 text-blue-700';
      case 'PUT':
      case 'PATCH':
        return 'bg-amber-50 text-amber-700';
      case 'DELETE':
        return 'bg-red-50 text-red-700';
    }
  }

  selectEndpoint(ep: ApiEndpoint): void {
    this.selectedId.set(ep.id);
    this.draft.set(structuredClone(ep));
    this.requestError.set(null);
  }

  async createNewEndpoint(): Promise<void> {
    const project = this.store.activeProject();
    if (!project) return;
    const baseUrl = project.baseUrl?.trim() || 'https://jsonplaceholder.typicode.com/posts';
    const next: ApiEndpoint = {
      id: `api_${Date.now()}`,
      projectId: project.id,
      name: 'Nueva consulta API',
      folder: 'General',
      method: 'GET',
      url: baseUrl,
      description: '',
      params: [],
      headers: [{ id: `h_${Date.now()}`, key: 'Accept', value: 'application/json', enabled: true }],
      auth: { type: 'none' },
      bodyType: 'none',
      bodyContent: '',
      updatedAt: new Date().toISOString(),
    };
    const updated = [...this.store.apis(), next];
    await this.store.saveApis(updated);
    this.selectEndpoint(next);
  }

  updateDraftField(
    field: 'name' | 'folder' | 'url' | 'description' | 'bodyContent',
    val: string,
  ): void {
    this.draft.update((ep) => (ep ? { ...ep, [field]: val } : null));
  }

  updateDraftMethod(val: string): void {
    const method = val as HttpMethod;
    this.draft.update((ep) => (ep ? { ...ep, method } : null));
  }

  updateBodyType(bodyType: 'none' | 'json' | 'form'): void {
    this.draft.update((ep) => (ep ? { ...ep, bodyType } : null));
  }

  addPair(kind: 'params' | 'headers'): void {
    const row: KeyValuePair = {
      id: `kv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      key: '',
      value: '',
      enabled: true,
    };
    this.draft.update((ep) => (ep ? { ...ep, [kind]: [...ep[kind], row] } : null));
  }

  togglePair(kind: 'params' | 'headers', id: string, enabled: boolean): void {
    this.draft.update((ep) =>
      ep
        ? {
            ...ep,
            [kind]: ep[kind].map((r) => (r.id === id ? { ...r, enabled } : r)),
          }
        : null,
    );
  }

  updatePair(kind: 'params' | 'headers', id: string, field: 'key' | 'value', val: string): void {
    this.draft.update((ep) =>
      ep
        ? {
            ...ep,
            [kind]: ep[kind].map((r) => (r.id === id ? { ...r, [field]: val } : r)),
          }
        : null,
    );
  }

  removePair(kind: 'params' | 'headers', id: string): void {
    this.draft.update((ep) =>
      ep ? { ...ep, [kind]: ep[kind].filter((r) => r.id !== id) } : null,
    );
  }

  updateAuthType(val: string): void {
    const type = val as 'none' | 'bearer' | 'apikey' | 'basic';
    this.draft.update((ep) =>
      ep ? { ...ep, auth: { ...ep.auth, type } } : null,
    );
  }

  updateAuthField(field: 'token' | 'headerName' | 'headerValue' | 'username' | 'password', val: string): void {
    this.draft.update((ep) =>
      ep ? { ...ep, auth: { ...ep.auth, [field]: val } } : null,
    );
  }

  applyVaultCredential(credId: string): void {
    if (!credId) return;
    const cred = this.store.credentials().find((c) => c.id === credId);
    const ep = this.draft();
    if (!cred || !ep) return;
    if (ep.auth.type === 'bearer') {
      this.updateAuthField('token', cred.secretValue);
    } else if (ep.auth.type === 'apikey') {
      this.updateAuthField('headerName', cred.usernameOrKey || 'X-API-Key');
      this.updateAuthField('headerValue', cred.secretValue);
    } else if (ep.auth.type === 'basic') {
      this.updateAuthField('username', cred.usernameOrKey);
      this.updateAuthField('password', cred.secretValue);
    }
    this.store.showNotice(`Credencial "${cred.name}" aplicada en la consulta.`);
  }

  prettifyBodyJson(): void {
    const ep = this.draft();
    if (!ep?.bodyContent) return;
    try {
      const formatted = JSON.stringify(JSON.parse(ep.bodyContent), null, 2);
      this.updateDraftField('bodyContent', formatted);
    } catch {
      this.store.showNotice('El cuerpo JSON tiene un error de sintaxis.', 'error');
    }
  }

  async saveCurrentEndpoint(): Promise<void> {
    const ep = this.draft();
    if (!ep) return;
    const exists = this.store.apis().some((a) => a.id === ep.id);
    const nextList = exists
      ? this.store.apis().map((a) => (a.id === ep.id ? ep : a))
      : [...this.store.apis(), ep];
    await this.store.saveApis(nextList);
    this.store.showNotice(`Endpoint "${ep.name}" guardado en el proyecto.`);
  }

  async deleteCurrentEndpoint(id: string): Promise<void> {
    const nextList = this.store.apis().filter((a) => a.id !== id);
    await this.store.saveApis(nextList);
    if (nextList.length > 0) {
      this.selectEndpoint(nextList[0]);
    } else {
      this.selectedId.set(null);
      this.draft.set(null);
    }
    this.store.showNotice('Endpoint eliminado.');
  }

  private buildFinalUrl(rawUrl: string, params: KeyValuePair[]): string {
    const activeParams = params.filter((p) => p.enabled && p.key.trim());
    if (!activeParams.length) return rawUrl;
    try {
      const urlObj = new URL(rawUrl);
      for (const p of activeParams) {
        urlObj.searchParams.set(p.key.trim(), p.value);
      }
      return urlObj.toString();
    } catch {
      const qs = activeParams
        .map((p) => `${encodeURIComponent(p.key.trim())}=${encodeURIComponent(p.value)}`)
        .join('&');
      return rawUrl.includes('?') ? `${rawUrl}&${qs}` : `${rawUrl}?${qs}`;
    }
  }

  async sendRequest(): Promise<void> {
    const ep = this.draft();
    if (!ep) return;
    this.isSending.set(true);
    this.requestError.set(null);

    const headersMap: Record<string, string> = {};
    for (const h of ep.headers) {
      if (h.enabled && h.key.trim()) {
        headersMap[h.key.trim()] = h.value;
      }
    }

    if (ep.auth.type === 'bearer' && ep.auth.token) {
      headersMap['Authorization'] = `Bearer ${ep.auth.token}`;
    } else if (ep.auth.type === 'apikey' && ep.auth.headerName && ep.auth.headerValue) {
      headersMap[ep.auth.headerName] = ep.auth.headerValue;
    } else if (ep.auth.type === 'basic' && ep.auth.username) {
      const encoded = btoa(`${ep.auth.username}:${ep.auth.password ?? ''}`);
      headersMap['Authorization'] = `Basic ${encoded}`;
    }

    if (ep.bodyType === 'json' && !headersMap['Content-Type']) {
      headersMap['Content-Type'] = 'application/json';
    } else if (ep.bodyType === 'form' && !headersMap['Content-Type']) {
      headersMap['Content-Type'] = 'application/x-www-form-urlencoded';
    }

    try {
      const snapshot: ApiResponseSnapshot = await this.store.executeApiRequest({
        method: ep.method,
        url: this.buildFinalUrl(ep.url, ep.params),
        headers: headersMap,
        body: ep.bodyType !== 'none' ? ep.bodyContent : undefined,
      });
      const updatedEp: ApiEndpoint = { ...ep, lastResponse: snapshot };
      this.draft.set(updatedEp);
      await this.store.saveApis(
        this.store.apis().map((a) => (a.id === updatedEp.id ? updatedEp : a)),
      );
    } catch (err: unknown) {
      const httpErr = err as { error?: { error?: string } };
      this.requestError.set(
        httpErr?.error?.error ??
          (err instanceof Error ? err.message : 'No se pudo completar la petición HTTP.'),
      );
    } finally {
      this.isSending.set(false);
    }
  }

  async sendToDocs(): Promise<void> {
    const ep = this.draft();
    const project = this.store.activeProject();
    if (!ep || !project) return;
    await this.saveCurrentEndpoint();

    const snippet = this.formatEndpointMarkdown(ep);
    const docs = this.store.docs();
    if (docs.length === 0) {
      await this.store.saveDocs([
        {
          id: `doc_${Date.now()}`,
          projectId: project.id,
          title: `Documentación de ${project.name}`,
          category: 'Contratos API',
          content: `# Documentación de ${project.name}\n\n${snippet}`,
          linkedApiIds: [ep.id],
          updatedAt: new Date().toISOString(),
        },
      ]);
    } else {
      const target = docs[0];
      const nextLinked = target.linkedApiIds.includes(ep.id)
        ? target.linkedApiIds
        : [...target.linkedApiIds, ep.id];
      const updatedDoc = {
        ...target,
        content: `${target.content.trim()}\n\n${snippet}`,
        linkedApiIds: nextLinked,
      };
      await this.store.saveDocs(docs.map((d, idx) => (idx === 0 ? updatedDoc : d)));
    }

    this.store.showNotice(`Endpoint "${ep.name}" insertado en Documentación.`);
    this.store.activeSection.set('docs');
  }

  private formatEndpointMarkdown(ep: ApiEndpoint): string {
    const headersLines = ep.headers
      .filter((h) => h.enabled && h.key.trim())
      .map((h) => `- \`${h.key}\`: \`${h.value}\``)
      .join('\n');
    const paramsLines = ep.params
      .filter((p) => p.enabled && p.key.trim())
      .map((p) => `- \`${p.key}\` = \`${p.value}\``)
      .join('\n');

    const parts = [
      `## ${ep.method} ${ep.name}`,
      `- **URL:** \`${ep.url}\``,
      ep.description ? `- **Descripción:** ${ep.description}` : '',
      paramsLines ? `### Parámetros\n${paramsLines}` : '',
      headersLines ? `### Encabezados\n${headersLines}` : '',
      ep.bodyType !== 'none' && ep.bodyContent
        ? `### Cuerpo de solicitud (${ep.bodyType})\n\`\`\`json\n${ep.bodyContent}\n\`\`\``
        : '',
      ep.lastResponse
        ? `### Respuesta de ejemplo (${ep.lastResponse.status} ${ep.lastResponse.statusText})\n\`\`\`json\n${ep.lastResponse.body.slice(0, 1500)}\n\`\`\``
        : '',
    ];
    return parts.filter(Boolean).join('\n\n');
  }

  async copyResponseBody(text: string): Promise<void> {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      this.store.showNotice('Respuesta copiada al portapapeles.');
    }
  }

  formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
}
