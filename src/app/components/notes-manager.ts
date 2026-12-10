import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import type { ProjectNote } from '../models/workspace.model';
import { WorkspaceStore } from '../services/workspace';

@Component({
  selector: 'app-notes-manager',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-4 min-h-[calc(100vh-11rem)]">
      <!-- Left Notes List -->
      <div class="xl:col-span-4 bg-white border border-slate-200 rounded-2xl p-4 flex flex-col">
        <div class="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <h2 class="font-display text-sm font-semibold text-slate-900">Notas del proyecto</h2>
          <button
            type="button"
            (click)="createNote()"
            class="py-1.5 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <mat-icon class="text-[16px]">add</mat-icon>
            <span>Nueva nota</span>
          </button>
        </div>

        <div class="mt-3 relative">
          <mat-icon class="text-slate-400 text-[18px] absolute left-2.5 top-1/2 -translate-y-1/2">search</mat-icon>
          <input
            type="text"
            [value]="searchTerm()"
            (input)="searchTerm.set(asValue($event))"
            placeholder="Buscar en notas..."
            class="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div class="mt-3 space-y-1.5 flex-1 overflow-y-auto max-h-[540px]">
          @for (note of filteredNotes(); track note.id) {
            <button
              type="button"
              (click)="selectNote(note)"
              class="w-full text-left p-3 rounded-xl border transition-colors cursor-pointer"
              [class]="
                selectedId() === note.id
                  ? 'bg-blue-50 border-blue-200 text-blue-950'
                  : 'bg-white border-slate-100 hover:border-slate-200 hover:bg-slate-50 text-slate-700'
              "
            >
              <div class="flex items-center justify-between gap-2">
                <p class="text-xs font-semibold truncate">{{ note.title }}</p>
                @if (note.pinned) {
                  <mat-icon class="text-blue-600 text-[15px] shrink-0">push_pin</mat-icon>
                }
              </div>
              <p class="text-[11px] text-slate-500 mt-1 line-clamp-2">
                {{ note.content || 'Nota vacía...' }}
              </p>
              <div class="flex items-center gap-2 text-[11px] text-slate-400 mt-1.5">
                <span>{{ note.category }}</span>
                <span aria-hidden="true">·</span>
                <span class="tabular-nums">{{ note.updatedAt.slice(0, 10) }}</span>
              </div>
            </button>
          } @empty {
            <div class="py-10 text-center">
              <p class="text-xs text-slate-500">Sin notas registradas en este proyecto.</p>
            </div>
          }
        </div>
      </div>

      <!-- Right Note Editor -->
      <div class="xl:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col">
        @if (draft(); as note) {
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div class="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                [value]="note.title"
                (input)="updateField('title', asValue($event))"
                placeholder="Título de la nota"
                class="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <input
                type="text"
                [value]="note.category"
                (input)="updateField('category', asValue($event))"
                placeholder="Categoría"
                class="px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <button
                type="button"
                (click)="togglePin()"
                class="py-1.5 px-3 rounded-lg border text-xs font-medium flex items-center gap-1 cursor-pointer"
                [class]="note.pinned ? 'border-blue-300 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600'"
              >
                <mat-icon class="text-[16px]">push_pin</mat-icon>
                <span>{{ note.pinned ? 'Fijada' : 'Fijar' }}</span>
              </button>
              <button
                type="button"
                (click)="saveNote()"
                class="py-1.5 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
              >
                <mat-icon class="text-[16px]">save</mat-icon>
                <span>Guardar</span>
              </button>
              <button
                type="button"
                (click)="deleteNote(note.id)"
                class="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                aria-label="Eliminar nota"
              >
                <mat-icon class="text-[18px]">delete_outline</mat-icon>
              </button>
            </div>
          </div>

          <textarea
            rows="18"
            [value]="note.content"
            (input)="updateField('content', asValue($event))"
            placeholder="Escribe acuerdos, observaciones de pruebas, comandos o minutas del proyecto..."
            class="mt-4 flex-1 w-full p-4 rounded-xl border border-slate-200 bg-slate-50/60 text-sm text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600 resize-y"
          ></textarea>
        } @else {
          <div class="py-16 text-center text-slate-500">
            <mat-icon class="text-3xl text-slate-300">sticky_note_2</mat-icon>
            <p class="text-sm mt-2">Selecciona una nota o crea una nueva para comenzar.</p>
          </div>
        }
      </div>
    </div>
  `,
})
export class NotesManager {
  readonly store = inject(WorkspaceStore);

  readonly searchTerm = signal('');
  readonly selectedId = signal<string | null>(null);
  readonly draft = signal<ProjectNote | null>(null);

  readonly filteredNotes = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const sorted = [...this.store.notes()].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
    if (!term) return sorted;
    return sorted.filter(
      (n) =>
        n.title.toLowerCase().includes(term) ||
        n.content.toLowerCase().includes(term) ||
        n.category.toLowerCase().includes(term),
    );
  });

  constructor() {
    effect(() => {
      const list = this.store.notes();
      const current = this.selectedId();
      if (list.length === 0) {
        this.selectedId.set(null);
        this.draft.set(null);
        return;
      }
      const found = list.find((n) => n.id === current) ?? list[0];
      if (found && found.id !== this.draft()?.id) {
        this.selectedId.set(found.id);
        this.draft.set(structuredClone(found));
      }
    });
  }

  asValue(ev: Event): string {
    return (ev.target as HTMLInputElement | HTMLTextAreaElement).value;
  }

  selectNote(note: ProjectNote): void {
    this.selectedId.set(note.id);
    this.draft.set(structuredClone(note));
  }

  async createNote(): Promise<void> {
    const project = this.store.activeProject();
    if (!project) return;
    const next: ProjectNote = {
      id: `note_${Date.now()}`,
      projectId: project.id,
      title: 'Nueva nota técnica',
      category: 'General',
      content: '',
      pinned: false,
      updatedAt: new Date().toISOString(),
    };
    await this.store.saveNotes([next, ...this.store.notes()]);
    this.selectNote(next);
  }

  updateField(field: 'title' | 'category' | 'content', val: string): void {
    this.draft.update((n) => (n ? { ...n, [field]: val } : null));
  }

  togglePin(): void {
    this.draft.update((n) => (n ? { ...n, pinned: !n.pinned } : null));
  }

  async saveNote(): Promise<void> {
    const note = this.draft();
    if (!note) return;
    const exists = this.store.notes().some((n) => n.id === note.id);
    const next = exists
      ? this.store.notes().map((n) => (n.id === note.id ? note : n))
      : [note, ...this.store.notes()];
    await this.store.saveNotes(next);
    this.store.showNotice(`Nota "${note.title}" guardada.`);
  }

  async deleteNote(id: string): Promise<void> {
    const next = this.store.notes().filter((n) => n.id !== id);
    await this.store.saveNotes(next);
    if (next.length > 0) {
      this.selectNote(next[0]);
    } else {
      this.selectedId.set(null);
      this.draft.set(null);
    }
    this.store.showNotice('Nota eliminada.');
  }
}
