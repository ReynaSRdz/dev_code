import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { WorkspaceStore } from '../services/workspace';
import type { WorkspaceSection } from '../models/workspace.model';

@Component({
  selector: 'app-project-overview',
  imports: [ReactiveFormsModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.activeProject(); as project) {
      <div class="space-y-6">
        <!-- Project Hero Summary -->
        <div class="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span class="font-mono font-medium text-blue-700">{{ project.code }}</span>
              <span aria-hidden="true">·</span>
              <span>Entorno: {{ project.environment }}</span>
              @if (project.baseUrl) {
                <span aria-hidden="true">·</span>
                <span class="font-mono truncate max-w-xs">{{ project.baseUrl }}</span>
              }
            </div>
            <h1 class="font-display text-2xl font-semibold text-slate-900 mt-1.5 [text-wrap:balance]">
              {{ project.name }}
            </h1>
            <p class="text-sm text-slate-600 mt-1 max-w-2xl">
              {{ project.description || 'Agrega una descripción técnica para orientar al equipo y al asistente IA.' }}
            </p>
          </div>

          <div class="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              (click)="openEditProject()"
              class="py-2 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <mat-icon class="text-[18px]">edit</mat-icon>
              <span>Editar proyecto</span>
            </button>
            <button
              type="button"
              (click)="navigateTo('api')"
              class="py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <mat-icon class="text-[18px]">bolt</mat-icon>
              <span>Probar API</span>
            </button>
          </div>
        </div>

        <!-- Edit Modal -->
        @if (isEditing()) {
          <div class="bg-white border border-blue-200 rounded-2xl p-6 shadow-sm">
            <div class="flex items-center justify-between mb-4">
              <h2 class="font-display text-lg font-semibold text-slate-900">Configuración del proyecto</h2>
              <button
                type="button"
                (click)="isEditing.set(false)"
                class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <mat-icon class="text-[20px]">close</mat-icon>
              </button>
            </div>
            <form [formGroup]="editForm" (ngSubmit)="saveEdit()" class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label for="edit-proj-name" class="block text-xs font-medium text-slate-700 mb-1">Nombre del proyecto</label>
                <input
                  id="edit-proj-name"
                  type="text"
                  formControlName="name"
                  class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label for="edit-proj-code" class="block text-xs font-medium text-slate-700 mb-1">Código</label>
                  <input
                    id="edit-proj-code"
                    type="text"
                    formControlName="code"
                    class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div>
                  <label for="edit-proj-env" class="block text-xs font-medium text-slate-700 mb-1">Entorno activo</label>
                  <select
                    id="edit-proj-env"
                    formControlName="environment"
                    class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="Desarrollo">Desarrollo</option>
                    <option value="Staging">Staging</option>
                    <option value="Producción">Producción</option>
                  </select>
                </div>
              </div>
              <div class="md:col-span-2">
                <label for="edit-proj-url" class="block text-xs font-medium text-slate-700 mb-1">URL Base de APIs</label>
                <input
                  id="edit-proj-url"
                  type="url"
                  formControlName="baseUrl"
                  placeholder="https://api.tudominio.com/v1"
                  class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <div class="md:col-span-2">
                <label for="edit-proj-desc" class="block text-xs font-medium text-slate-700 mb-1">Descripción</label>
                <textarea
                  id="edit-proj-desc"
                  rows="2"
                  formControlName="description"
                  class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                ></textarea>
              </div>
              <div class="md:col-span-2 flex items-center justify-between pt-2">
                <button
                  type="button"
                  (click)="confirmDelete.set(true)"
                  class="py-2 px-3 rounded-xl text-red-600 hover:bg-red-50 text-sm font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <mat-icon class="text-[18px]">delete_outline</mat-icon>
                  <span>Eliminar proyecto</span>
                </button>
                <div class="flex items-center gap-2">
                  <button
                    type="button"
                    (click)="isEditing.set(false)"
                    class="py-2 px-4 rounded-xl border border-slate-200 text-slate-600 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    class="py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer"
                  >
                    Guardar cambios
                  </button>
                </div>
              </div>
            </form>

            @if (confirmDelete()) {
              <div class="mt-4 p-4 rounded-xl bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p class="text-sm text-red-800">
                  ¿Seguro que deseas eliminar <strong>{{ project.name }}</strong> y todos sus endpoints, diagramas y credenciales?
                </p>
                <div class="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    (click)="confirmDelete.set(false)"
                    class="py-1.5 px-3 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    (click)="deleteCurrentProject(project.id)"
                    class="py-1.5 px-3 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-medium text-white cursor-pointer"
                  >
                    Confirmar eliminación
                  </button>
                </div>
              </div>
            }
          </div>
        }

        <!-- Workspace KPI Summary Strip -->
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
          <button
            type="button"
            (click)="navigateTo('api')"
            class="text-left bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-5 transition-colors cursor-pointer"
          >
            <div class="flex items-center justify-between text-slate-500">
              <span class="text-xs font-medium">Consultas API</span>
              <mat-icon class="text-blue-600 text-[20px]">api</mat-icon>
            </div>
            <p class="font-display text-2xl font-semibold text-slate-900 mt-2 tabular-nums">
              {{ store.apis().length }}
            </p>
            <p class="text-xs text-slate-500 mt-1">Endpoints en colección</p>
          </button>

          <button
            type="button"
            (click)="navigateTo('docs')"
            class="text-left bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-5 transition-colors cursor-pointer"
          >
            <div class="flex items-center justify-between text-slate-500">
              <span class="text-xs font-medium">Documentación</span>
              <mat-icon class="text-blue-600 text-[20px]">description</mat-icon>
            </div>
            <p class="font-display text-2xl font-semibold text-slate-900 mt-2 tabular-nums">
              {{ store.docs().length }}
            </p>
            <p class="text-xs text-slate-500 mt-1">Páginas técnicas</p>
          </button>

          <button
            type="button"
            (click)="navigateTo('kanban')"
            class="text-left bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-5 transition-colors cursor-pointer"
          >
            <div class="flex items-center justify-between text-slate-500">
              <span class="text-xs font-medium">Actividades Kanban</span>
              <mat-icon class="text-blue-600 text-[20px]">view_kanban</mat-icon>
            </div>
            <p class="font-display text-2xl font-semibold text-slate-900 mt-2 tabular-nums">
              {{ store.tasks().length }}
            </p>
            <p class="text-xs text-slate-500 mt-1">Tareas del proyecto</p>
          </button>

          <button
            type="button"
            (click)="navigateTo('vault')"
            class="text-left bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-5 transition-colors cursor-pointer"
          >
            <div class="flex items-center justify-between text-slate-500">
              <span class="text-xs font-medium">Credenciales</span>
              <mat-icon class="text-blue-600 text-[20px]">vpn_key</mat-icon>
            </div>
            <p class="font-display text-2xl font-semibold text-slate-900 mt-2 tabular-nums">
              {{ store.credentials().length }}
            </p>
            <p class="text-xs text-slate-500 mt-1">Credenciales ficticias</p>
          </button>
        </div>

        <!-- Quick module access grid -->
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div class="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6">
            <div class="flex items-center justify-between mb-4">
              <h2 class="font-display text-base font-semibold text-slate-900">Módulos del proyecto</h2>
              <span class="text-xs text-slate-500">Todo aislado bajo {{ project.code }}</span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              @for (item of quickLinks; track item.section) {
                <button
                  type="button"
                  (click)="navigateTo(item.section)"
                  class="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/40 text-left transition-colors cursor-pointer"
                >
                  <div class="w-9 h-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                    <mat-icon class="text-[20px]">{{ item.icon }}</mat-icon>
                  </div>
                  <div class="min-w-0">
                    <p class="text-sm font-medium text-slate-900">{{ item.title }}</p>
                    <p class="text-xs text-slate-500 mt-0.5 line-clamp-2">{{ item.desc }}</p>
                  </div>
                </button>
              }
            </div>
          </div>

          <div class="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <h2 class="font-display text-base font-semibold text-slate-900">Próximas consultas</h2>
              <p class="text-xs text-slate-500 mt-0.5">Agenda vinculada a este proyecto</p>

              <div class="mt-4 space-y-3">
                @for (evt of store.events().slice(0, 4); track evt.id) {
                  <div class="p-3 rounded-xl border border-slate-100 bg-slate-50/70">
                    <p class="text-sm font-medium text-slate-900 truncate">{{ evt.title }}</p>
                    <div class="flex items-center gap-2 text-xs text-slate-500 mt-1 tabular-nums">
                      <span>{{ evt.date }}</span>
                      <span aria-hidden="true">·</span>
                      <span>{{ evt.startTime }} - {{ evt.endTime }}</span>
                      <span aria-hidden="true">·</span>
                      <span>{{ evt.eventType }}</span>
                    </div>
                  </div>
                } @empty {
                  <div class="py-8 text-center">
                    <p class="text-sm text-slate-500">Sin consultas programadas aún.</p>
                  </div>
                }
              </div>
            </div>

            <button
              type="button"
              (click)="navigateTo('calendar')"
              class="mt-4 w-full py-2 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm font-medium text-blue-700 flex items-center justify-center gap-2 cursor-pointer"
            >
              <mat-icon class="text-[18px]">calendar_month</mat-icon>
              <span>Abrir calendario</span>
            </button>
          </div>
        </div>
      </div>
    } @else {
      <div class="bg-white border border-slate-200 rounded-2xl p-10 text-center max-w-lg mx-auto mt-8">
        <div class="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
          <mat-icon>folder_open</mat-icon>
        </div>
        <h2 class="font-display text-xl font-semibold text-slate-900 mt-4">
          Aún no tienes proyectos en tu espacio
        </h2>
        <p class="text-sm text-slate-600 mt-2">
          Crea tu primer proyecto para organizar APIs, documentación, diagramas, tareas Kanban, calendario y credenciales de manera independiente.
        </p>
        <button
          type="button"
          (click)="requestNewProject.emit()"
          class="mt-6 py-2.5 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
        >
          <mat-icon class="text-[18px]">add</mat-icon>
          <span>Crear primer proyecto</span>
        </button>
      </div>
    }
  `,
})
export class ProjectOverview {
  readonly store = inject(WorkspaceStore);
  private readonly fb = inject(FormBuilder);

  readonly requestNewProject = output<void>();

  readonly isEditing = signal(false);
  readonly confirmDelete = signal(false);

  readonly editForm = this.fb.nonNullable.group({
    name: ['', Validators.required],
    code: ['', Validators.required],
    environment: ['Desarrollo' as 'Desarrollo' | 'Staging' | 'Producción'],
    baseUrl: [''],
    description: [''],
  });

  readonly quickLinks: {
    section: WorkspaceSection;
    title: string;
    desc: string;
    icon: string;
  }[] = [
    {
      section: 'api',
      title: 'Explorador de APIs',
      desc: 'Prueba peticiones desde el navegador; CORS depende del servicio.',
      icon: 'api',
    },
    {
      section: 'docs',
      title: 'Documentación Técnica',
      desc: 'Redacta guías e inserta endpoints y ejemplos de respuesta.',
      icon: 'description',
    },
    {
      section: 'diagrams',
      title: 'Diagramas de Arquitectura',
      desc: 'Crea mapas visuales de microservicios, bases de datos y conexiones.',
      icon: 'account_tree',
    },
    {
      section: 'notes',
      title: 'Notas del Proyecto',
      desc: 'Apuntes rápidos, checklists operativos y minutas técnicas.',
      icon: 'sticky_note_2',
    },
    {
      section: 'kanban',
      title: 'Tablero Kanban',
      desc: 'Organiza pendientes, progreso, revisión y entregables.',
      icon: 'view_kanban',
    },
    {
      section: 'ai',
      title: 'Asistente IA',
      desc: 'Explora el flujo de chat; las respuestas son simuladas en esta demo.',
      icon: 'auto_awesome',
    },
  ];

  navigateTo(section: WorkspaceSection): void {
    this.store.activeSection.set(section);
  }

  openEditProject(): void {
    const p = this.store.activeProject();
    if (!p) return;
    this.editForm.setValue({
      name: p.name,
      code: p.code,
      environment: p.environment,
      baseUrl: p.baseUrl,
      description: p.description,
    });
    this.confirmDelete.set(false);
    this.isEditing.set(true);
  }

  async saveEdit(): Promise<void> {
    const p = this.store.activeProject();
    if (!p || this.editForm.invalid) return;
    await this.store.updateProject(p.id, this.editForm.getRawValue());
    this.isEditing.set(false);
  }

  async deleteCurrentProject(id: string): Promise<void> {
    await this.store.deleteProject(id);
    this.isEditing.set(false);
    this.confirmDelete.set(false);
  }
}
