import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import type { WorkspaceSection } from '../models/workspace.model';
import { WorkspaceStore } from '../services/workspace';
import { AiChat } from './ai-chat';
import { ApiExplorer } from './api-explorer';
import { ArchitectureDiagrams } from './architecture-diagrams';
import { CalendarConsults } from './calendar-consults';
import { CredentialsVault } from './credentials-vault';
import { DocsEditor } from './docs-editor';
import { KanbanBoard } from './kanban-board';
import { NotesManager } from './notes-manager';
import { ProjectOverview } from './project-overview';

@Component({
  selector: 'app-workspace-shell',
  imports: [
    ReactiveFormsModule,
    MatIconModule,
    ProjectOverview,
    ApiExplorer,
    DocsEditor,
    NotesManager,
    ArchitectureDiagrams,
    KanbanBoard,
    CalendarConsults,
    CredentialsVault,
    AiChat,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen bg-slate-50 flex">
      <!-- Mobile sidebar backdrop -->
      @if (mobileMenuOpen()) {
        <button
          type="button"
          aria-label="Cerrar menú lateral"
          (click)="mobileMenuOpen.set(false)"
          class="fixed inset-0 bg-slate-900/50 z-30 lg:hidden cursor-pointer"
        ></button>
      }

      <!-- Left Navigation Sidebar -->
      <aside
        class="fixed lg:sticky top-0 left-0 z-40 h-screen w-64 bg-slate-900 text-slate-100 flex flex-col shrink-0 transition-transform duration-200 lg:translate-x-0"
        [class]="mobileMenuOpen() ? 'translate-x-0' : '-translate-x-full'"
      >
        <!-- Brand Header -->
        <div class="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
          <div class="flex items-center gap-2.5">
            <div class="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
              <mat-icon class="text-white text-[18px]">layers</mat-icon>
            </div>
            <span class="font-display text-base font-semibold tracking-tight text-white">DevCore</span>
          </div>
          <button
            type="button"
            (click)="mobileMenuOpen.set(false)"
            class="lg:hidden p-1 text-slate-400 hover:text-white cursor-pointer"
            aria-label="Cerrar menú"
          >
            <mat-icon>close</mat-icon>
          </button>
        </div>

        <!-- Isolated Project Switcher -->
        <div class="p-4 border-b border-white/10 space-y-2 shrink-0">
          <div class="flex items-center justify-between">
            <label for="project-switcher" class="text-[11px] font-medium text-slate-400">
              Proyecto activo
            </label>
            <button
              type="button"
              (click)="openNewProjectModal()"
              class="text-[11px] font-medium text-blue-400 hover:text-blue-300 flex items-center gap-0.5 cursor-pointer"
            >
              <mat-icon class="text-[14px]">add</mat-icon>
              <span>Nuevo</span>
            </button>
          </div>

          <select
            id="project-switcher"
            [value]="store.activeProjectId() ?? ''"
            (change)="onProjectChange($event)"
            class="w-full px-3 py-2 rounded-xl bg-slate-800 border border-white/10 text-xs font-medium text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            @if (store.projects().length === 0) {
              <option value="">Sin proyectos</option>
            }
            @for (proj of store.projects(); track proj.id) {
              <option [value]="proj.id">{{ proj.code }} — {{ proj.name }}</option>
            }
          </select>
        </div>

        <!-- Module Links -->
        <nav class="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          @for (item of navItems; track item.id) {
            <button
              type="button"
              (click)="selectSection(item.id)"
              [disabled]="!store.activeProject() && item.id !== 'overview'"
              class="w-full px-3 py-2.5 rounded-xl text-left text-sm font-medium transition-colors flex items-center gap-3 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              [class]="
                store.activeSection() === item.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              "
            >
              <mat-icon class="text-[19px] shrink-0">{{ item.icon }}</mat-icon>
              <span class="truncate">{{ item.label }}</span>
            </button>
          }
        </nav>

        <!-- Account Footer -->
        <div class="p-4 border-t border-white/10 shrink-0">
          @if (store.user(); as user) {
            <div class="flex items-center justify-between gap-2">
              <div class="min-w-0">
                <p class="text-xs font-semibold text-white truncate">{{ user.name }}</p>
                <p class="text-[11px] text-slate-400 truncate">{{ user.email }}</p>
              </div>
              <button
                type="button"
                (click)="store.logout()"
                class="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
                aria-label="Cerrar sesión"
                title="Cerrar sesión"
              >
                <mat-icon class="text-[18px]">logout</mat-icon>
              </button>
            </div>
          }
        </div>
      </aside>

      <!-- Main Viewport -->
      <div class="flex-1 flex flex-col min-w-0">
        <!-- Clean 3-zone Top Header -->
        <header class="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div class="flex items-center gap-3 min-w-0">
            <button
              type="button"
              (click)="mobileMenuOpen.set(true)"
              class="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label="Abrir menú"
            >
              <mat-icon class="text-[20px]">menu</mat-icon>
            </button>

            <div class="flex items-center gap-2 text-sm min-w-0">
              <span class="text-slate-500 truncate max-w-[160px] sm:max-w-xs">
                {{ store.activeProject()?.name || 'Sin proyecto seleccionado' }}
              </span>
              <span class="text-slate-300" aria-hidden="true">/</span>
              <span class="font-display font-semibold text-slate-900 whitespace-nowrap">
                {{ currentSectionLabel() }}
              </span>
            </div>
          </div>

          <div class="flex items-center gap-3 shrink-0">
            <span class="hidden sm:inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
              <mat-icon class="text-[13px]">science</mat-icon>
              Demo local
            </span>
            @if (store.isSyncing()) {
              <span class="text-xs text-blue-700 hidden sm:inline">Guardando...</span>
            }
            <button
              type="button"
              (click)="openNewProjectModal()"
              class="py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <mat-icon class="text-[16px]">create_new_folder</mat-icon>
              <span>Nuevo proyecto</span>
            </button>
          </div>
        </header>

        <!-- Feedback Toast -->
        @if (store.statusNotice(); as notice) {
          <div class="px-4 sm:px-6 pt-4">
            <div
              class="px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-3"
              [class]="
                notice.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-blue-50 border-blue-200 text-blue-900'
              "
            >
              <span>{{ notice.text }}</span>
              <button type="button" (click)="store.statusNotice.set(null)" class="opacity-70 hover:opacity-100 cursor-pointer">
                <mat-icon class="text-[16px]">close</mat-icon>
              </button>
            </div>
          </div>
        }

        <!-- Active Section Content -->
        <main class="flex-1 p-4 sm:p-6">
          @if (store.isLoadingWorkspace()) {
            <div class="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500">
              <mat-icon class="text-blue-600 animate-spin text-3xl">autorenew</mat-icon>
              <p class="text-sm mt-3">Cargando espacio del proyecto...</p>
            </div>
          } @else {
            @switch (store.activeSection()) {
              @case ('overview') {
                <app-project-overview (requestNewProject)="openNewProjectModal()" />
              }
              @case ('api') {
                <app-api-explorer />
              }
              @case ('docs') {
                <app-docs-editor />
              }
              @case ('notes') {
                <app-notes-manager />
              }
              @case ('diagrams') {
                <app-architecture-diagrams />
              }
              @case ('kanban') {
                <app-kanban-board />
              }
              @case ('calendar') {
                <app-calendar-consults />
              }
              @case ('vault') {
                <app-credentials-vault />
              }
              @case ('ai') {
                <app-ai-chat />
              }
            }
          }
        </main>
      </div>
    </div>

    <!-- New Project Modal -->
    @if (showNewProjectModal()) {
      <div class="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
        <div class="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 shadow-xl">
          <div class="flex items-center justify-between mb-4">
            <h2 class="font-display text-lg font-semibold text-slate-900">Crear nuevo proyecto</h2>
            <button
              type="button"
              (click)="showNewProjectModal.set(false)"
              class="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <mat-icon>close</mat-icon>
            </button>
          </div>

          <form [formGroup]="newProjectForm" (ngSubmit)="submitNewProject()" class="space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="sm:col-span-2">
                <label for="new-proj-name" class="block text-xs font-medium text-slate-700 mb-1">Nombre del proyecto</label>
                <input
                  id="new-proj-name"
                  type="text"
                  formControlName="name"
                  placeholder="Ej. Plataforma E-Commerce"
                  class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label for="new-proj-code" class="block text-xs font-medium text-slate-700 mb-1">Código</label>
                <input
                  id="new-proj-code"
                  type="text"
                  formControlName="code"
                  placeholder="ECOM-01"
                  class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono uppercase"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label for="new-proj-env" class="block text-xs font-medium text-slate-700 mb-1">Entorno</label>
                <select id="new-proj-env" formControlName="environment" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                  <option value="Desarrollo">Desarrollo</option>
                  <option value="Staging">Staging</option>
                  <option value="Producción">Producción</option>
                </select>
              </div>
              <div>
                <label for="new-proj-url" class="block text-xs font-medium text-slate-700 mb-1">URL Base (opcional)</label>
                <input
                  id="new-proj-url"
                  type="url"
                  formControlName="baseUrl"
                  placeholder="https://api.tuproyecto.com"
                  class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                />
              </div>
            </div>

            <div>
              <label for="new-proj-desc" class="block text-xs font-medium text-slate-700 mb-1">Descripción técnica</label>
              <textarea
                id="new-proj-desc"
                rows="3"
                formControlName="description"
                placeholder="Objetivo del proyecto, arquitectura principal..."
                class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              ></textarea>
            </div>

            <div class="flex justify-end gap-2 pt-2">
              <button
                type="button"
                (click)="showNewProjectModal.set(false)"
                class="py-2 px-4 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                [disabled]="newProjectForm.invalid"
                class="py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium cursor-pointer"
              >
                Crear proyecto
              </button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class WorkspaceShell {
  readonly store = inject(WorkspaceStore);
  private readonly fb = inject(FormBuilder);

  readonly mobileMenuOpen = signal(false);
  readonly showNewProjectModal = signal(false);

  readonly navItems: { id: WorkspaceSection; label: string; icon: string }[] = [
    { id: 'overview', label: 'Resumen', icon: 'dashboard' },
    { id: 'api', label: 'Explorador de APIs', icon: 'api' },
    { id: 'docs', label: 'Documentación', icon: 'description' },
    { id: 'notes', label: 'Notas', icon: 'sticky_note_2' },
    { id: 'diagrams', label: 'Diagramas', icon: 'account_tree' },
    { id: 'kanban', label: 'Tablero Kanban', icon: 'view_kanban' },
    { id: 'calendar', label: 'Calendario', icon: 'calendar_month' },
    { id: 'vault', label: 'Credenciales', icon: 'vpn_key' },
    { id: 'ai', label: 'Asistente IA', icon: 'auto_awesome' },
  ];

  readonly currentSectionLabel = computed(() => {
    const id = this.store.activeSection();
    return this.navItems.find((i) => i.id === id)?.label ?? 'Resumen';
  });

  readonly newProjectForm = this.fb.nonNullable.group({
    name: ['', Validators.required],
    code: ['PRJ-01', Validators.required],
    environment: ['Desarrollo' as 'Desarrollo' | 'Staging' | 'Producción'],
    baseUrl: [''],
    description: [''],
  });

  selectSection(section: WorkspaceSection): void {
    this.store.activeSection.set(section);
    this.mobileMenuOpen.set(false);
  }

  async onProjectChange(ev: Event): Promise<void> {
    const projectId = (ev.target as HTMLSelectElement).value;
    if (!projectId) return;
    await this.store.selectProject(projectId);
  }

  openNewProjectModal(): void {
    this.newProjectForm.reset({
      name: '',
      code: `PRJ-0${this.store.projects().length + 1}`,
      environment: 'Desarrollo',
      baseUrl: '',
      description: '',
    });
    this.showNewProjectModal.set(true);
  }

  async submitNewProject(): Promise<void> {
    if (this.newProjectForm.invalid) return;
    await this.store.createProject(this.newProjectForm.getRawValue());
    this.showNewProjectModal.set(false);
  }
}
