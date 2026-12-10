import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import type { KanbanColumnId, KanbanTask } from '../models/workspace.model';
import { WorkspaceStore } from '../services/workspace';

@Component({
  selector: 'app-kanban-board',
  imports: [ReactiveFormsModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <!-- Top Filter & Action Bar -->
      <div class="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-base font-semibold text-slate-900">Tablero de Actividades</h2>
          <p class="text-xs text-slate-500 mt-0.5">
            Arrastra tarjetas entre columnas o usa los botones rápidos para actualizar su estado.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <input
            type="text"
            [value]="searchTerm()"
            (input)="searchTerm.set(asValue($event))"
            placeholder="Buscar actividad..."
            class="px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <button
            type="button"
            (click)="openNewTask('todo')"
            class="py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <mat-icon class="text-[16px]">add</mat-icon>
            <span>Nueva actividad</span>
          </button>
        </div>
      </div>

      <!-- Create / Edit Task Drawer -->
      @if (showForm()) {
        <div class="bg-white border border-blue-200 rounded-2xl p-5 shadow-sm">
          <div class="flex items-center justify-between mb-3">
            <h3 class="font-display text-sm font-semibold text-slate-900">
              {{ editingTaskId() ? 'Editar actividad' : 'Nueva actividad Kanban' }}
            </h3>
            <button type="button" (click)="showForm.set(false)" class="text-slate-400 hover:text-slate-700 cursor-pointer">
              <mat-icon class="text-[20px]">close</mat-icon>
            </button>
          </div>

          <form [formGroup]="taskForm" (ngSubmit)="submitTask()" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div class="sm:col-span-2">
              <label for="task-title" class="block text-xs font-medium text-slate-700 mb-1">Título</label>
              <input
                id="task-title"
                type="text"
                formControlName="title"
                placeholder="Ej. Integrar webhook de confirmación"
                class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>

            <div>
              <label for="task-column" class="block text-xs font-medium text-slate-700 mb-1">Columna</label>
              <select id="task-column" formControlName="column" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white">
                @for (col of columns; track col.id) {
                  <option [value]="col.id">{{ col.title }}</option>
                }
              </select>
            </div>

            <div>
              <label for="task-priority" class="block text-xs font-medium text-slate-700 mb-1">Prioridad</label>
              <select id="task-priority" formControlName="priority" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white">
                <option value="Baja">Baja</option>
                <option value="Media">Media</option>
                <option value="Alta">Alta</option>
                <option value="Crítica">Crítica</option>
              </select>
            </div>

            <div>
              <label for="task-assignee" class="block text-xs font-medium text-slate-700 mb-1">Responsable</label>
              <input
                id="task-assignee"
                type="text"
                formControlName="assignee"
                placeholder="Nombre o rol"
                class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>

            <div>
              <label for="task-tag" class="block text-xs font-medium text-slate-700 mb-1">Etiqueta</label>
              <input
                id="task-tag"
                type="text"
                formControlName="tag"
                placeholder="APIs, Frontend, QA..."
                class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>

            <div>
              <label for="task-due" class="block text-xs font-medium text-slate-700 mb-1">Fecha límite</label>
              <input
                id="task-due"
                type="date"
                formControlName="dueDate"
                class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>

            <div class="sm:col-span-2 lg:col-span-4">
              <label for="task-desc" class="block text-xs font-medium text-slate-700 mb-1">Descripción</label>
              <textarea
                id="task-desc"
                rows="2"
                formControlName="description"
                class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              ></textarea>
            </div>

            <div class="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
              <button
                type="button"
                (click)="showForm.set(false)"
                class="py-2 px-4 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                class="py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium cursor-pointer"
              >
                Guardar actividad
              </button>
            </div>
          </form>
        </div>
      }

      <!-- 4-Column Kanban Grid -->
      <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
        @for (col of columns; track col.id; let colIdx = $index) {
          <div
            (dragover)="onDragOver($event)"
            (drop)="onDrop(col.id)"
            class="bg-slate-100/80 border border-slate-200 rounded-2xl p-3.5 min-h-[420px] flex flex-col"
          >
            <div class="flex items-center justify-between pb-3 border-b border-slate-200/80">
              <div class="flex items-center gap-2">
                <h3 class="font-display text-sm font-semibold text-slate-900">{{ col.title }}</h3>
                <span class="text-xs font-mono text-slate-500 tabular-nums">{{ tasksForColumn(col.id).length }}</span>
              </div>
              <button
                type="button"
                (click)="openNewTask(col.id)"
                class="p-1 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-white cursor-pointer"
                aria-label="Agregar en columna"
              >
                <mat-icon class="text-[18px]">add</mat-icon>
              </button>
            </div>

            <div class="mt-3 space-y-2.5 flex-1">
              @for (task of tasksForColumn(col.id); track task.id) {
                <div
                  draggable="true"
                  (dragstart)="onDragStart(task.id)"
                  class="bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-3.5 shadow-xs space-y-2 cursor-grab active:cursor-grabbing"
                >
                  <div class="flex items-start justify-between gap-2">
                    <p class="text-xs font-semibold text-slate-900 leading-snug">{{ task.title }}</p>
                    <div class="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        (click)="editTask(task)"
                        class="p-1 text-slate-400 hover:text-blue-700 cursor-pointer"
                        aria-label="Editar tarea"
                      >
                        <mat-icon class="text-[15px]">edit</mat-icon>
                      </button>
                      <button
                        type="button"
                        (click)="deleteTask(task.id)"
                        class="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        aria-label="Eliminar tarea"
                      >
                        <mat-icon class="text-[15px]">delete_outline</mat-icon>
                      </button>
                    </div>
                  </div>

                  @if (task.description) {
                    <p class="text-[11px] text-slate-500 line-clamp-2">{{ task.description }}</p>
                  }

                  <div class="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                    <span [class]="priorityClass(task.priority)">{{ task.priority }}</span>
                    @if (task.tag) {
                      <span aria-hidden="true">·</span>
                      <span>{{ task.tag }}</span>
                    }
                    @if (task.dueDate) {
                      <span aria-hidden="true">·</span>
                      <span class="tabular-nums">{{ task.dueDate }}</span>
                    }
                  </div>

                  <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                    <span class="truncate">{{ task.assignee || 'Sin asignar' }}</span>
                    <div class="flex items-center gap-1 shrink-0">
                      @if (colIdx > 0) {
                        <button
                          type="button"
                          (click)="moveTask(task.id, columns[colIdx - 1].id)"
                          class="p-0.5 rounded hover:bg-slate-100 text-slate-500 hover:text-blue-700 cursor-pointer"
                          aria-label="Mover a columna anterior"
                        >
                          <mat-icon class="text-[16px]">chevron_left</mat-icon>
                        </button>
                      }
                      @if (colIdx < columns.length - 1) {
                        <button
                          type="button"
                          (click)="moveTask(task.id, columns[colIdx + 1].id)"
                          class="p-0.5 rounded hover:bg-slate-100 text-slate-500 hover:text-blue-700 cursor-pointer"
                          aria-label="Mover a columna siguiente"
                        >
                          <mat-icon class="text-[16px]">chevron_right</mat-icon>
                        </button>
                      }
                    </div>
                  </div>
                </div>
              } @empty {
                <div class="py-8 text-center text-[11px] text-slate-400">
                  Sin tarjetas aquí
                </div>
              }
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class KanbanBoard {
  readonly store = inject(WorkspaceStore);
  private readonly fb = inject(FormBuilder);

  readonly searchTerm = signal('');
  readonly showForm = signal(false);
  readonly editingTaskId = signal<string | null>(null);
  private draggedTaskId: string | null = null;

  readonly columns: { id: KanbanColumnId; title: string }[] = [
    { id: 'todo', title: 'Por hacer' },
    { id: 'in_progress', title: 'En progreso' },
    { id: 'review', title: 'En revisión' },
    { id: 'done', title: 'Completado' },
  ];

  readonly filteredTasks = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const all = this.store.tasks();
    if (!term) return all;
    return all.filter(
      (t) =>
        t.title.toLowerCase().includes(term) ||
        t.description.toLowerCase().includes(term) ||
        t.tag.toLowerCase().includes(term),
    );
  });

  readonly taskForm = this.fb.nonNullable.group({
    title: ['', Validators.required],
    description: [''],
    column: ['todo' as KanbanColumnId],
    priority: ['Media' as 'Baja' | 'Media' | 'Alta' | 'Crítica'],
    assignee: [''],
    tag: ['General'],
    dueDate: [new Date().toISOString().slice(0, 10)],
  });

  asValue(ev: Event): string {
    return (ev.target as HTMLInputElement).value;
  }

  tasksForColumn(col: KanbanColumnId): KanbanTask[] {
    return this.filteredTasks().filter((t) => t.column === col);
  }

  priorityClass(priority: KanbanTask['priority']): string {
    switch (priority) {
      case 'Crítica':
        return 'font-semibold text-red-700';
      case 'Alta':
        return 'font-semibold text-amber-700';
      case 'Media':
        return 'font-medium text-blue-700';
      case 'Baja':
        return 'text-slate-500';
    }
  }

  openNewTask(col: KanbanColumnId): void {
    this.editingTaskId.set(null);
    this.taskForm.reset({
      title: '',
      description: '',
      column: col,
      priority: 'Media',
      assignee: '',
      tag: 'General',
      dueDate: new Date().toISOString().slice(0, 10),
    });
    this.showForm.set(true);
  }

  editTask(task: KanbanTask): void {
    this.editingTaskId.set(task.id);
    this.taskForm.setValue({
      title: task.title,
      description: task.description,
      column: task.column,
      priority: task.priority,
      assignee: task.assignee,
      tag: task.tag,
      dueDate: task.dueDate,
    });
    this.showForm.set(true);
  }

  async submitTask(): Promise<void> {
    const project = this.store.activeProject();
    if (!project || this.taskForm.invalid) return;
    const raw = this.taskForm.getRawValue();
    const editId = this.editingTaskId();

    if (editId) {
      const next = this.store.tasks().map((t) =>
        t.id === editId ? { ...t, ...raw, updatedAt: new Date().toISOString() } : t,
      );
      await this.store.saveTasks(next);
      this.store.showNotice('Actividad actualizada.');
    } else {
      const nextTask: KanbanTask = {
        id: `task_${Date.now()}`,
        projectId: project.id,
        ...raw,
        order: this.store.tasks().length,
        updatedAt: new Date().toISOString(),
      };
      await this.store.saveTasks([...this.store.tasks(), nextTask]);
      this.store.showNotice('Actividad agregada al tablero.');
    }
    this.showForm.set(false);
  }

  async moveTask(taskId: string, nextCol: KanbanColumnId): Promise<void> {
    const next = this.store.tasks().map((t) =>
      t.id === taskId ? { ...t, column: nextCol, updatedAt: new Date().toISOString() } : t,
    );
    await this.store.saveTasks(next);
  }

  async deleteTask(taskId: string): Promise<void> {
    await this.store.saveTasks(this.store.tasks().filter((t) => t.id !== taskId));
    this.store.showNotice('Actividad eliminada.');
  }

  onDragStart(taskId: string): void {
    this.draggedTaskId = taskId;
  }

  onDragOver(ev: DragEvent): void {
    ev.preventDefault();
  }

  async onDrop(col: KanbanColumnId): Promise<void> {
    if (!this.draggedTaskId) return;
    const id = this.draggedTaskId;
    this.draggedTaskId = null;
    await this.moveTask(id, col);
  }
}
