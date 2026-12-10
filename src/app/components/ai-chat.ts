import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { WorkspaceStore } from '../services/workspace';

@Component({
  selector: 'app-ai-chat',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bg-white border border-slate-200 rounded-2xl flex flex-col h-[calc(100vh-11rem)] overflow-hidden">
      <!-- Top Context Header -->
      <div class="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70">
        <div>
          <h2 class="font-display text-base font-semibold text-slate-900">
            Chat de IA (demo)
          </h2>
          <p class="text-xs text-slate-500 mt-0.5">
            Contexto de ejemplo:
            <strong class="text-slate-700">{{ store.activeProject()?.name }}</strong>
            · Respuestas simuladas; requiere backend para conectar una IA.
          </p>
        </div>

        <button
          type="button"
          (click)="store.clearAiChat()"
          class="py-1.5 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap cursor-pointer"
        >
          <mat-icon class="text-[16px]">delete_sweep</mat-icon>
          <span>Limpiar chat</span>
        </button>
      </div>

      <!-- Messages Viewport -->
      <div class="flex-1 overflow-y-auto p-5 space-y-4">
        @if (store.activeAiMessages().length === 0) {
          <div class="max-w-2xl mx-auto py-8 text-center">
            <div class="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
              <mat-icon>auto_awesome</mat-icon>
            </div>
            <h3 class="font-display text-lg font-semibold text-slate-900 mt-4">
              Pregunta o redacta usando la documentación de tu proyecto
            </h3>
            <p class="text-sm text-slate-500 mt-1.5">
              El asistente analiza las páginas de documentación, endpoints de API, diagramas de arquitectura y notas de este proyecto (sin acceder a los secretos de tu bóveda).
            </p>

            <div class="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
              @for (prompt of starterPrompts; track prompt) {
                <button
                  type="button"
                  (click)="askPrompt(prompt)"
                  class="p-3 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50/50 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
                >
                  {{ prompt }}
                </button>
              }
            </div>
          </div>
        } @else {
          @for (msg of store.activeAiMessages(); track msg.id) {
            <div
              class="flex"
              [class]="msg.role === 'user' ? 'justify-end' : 'justify-start'"
            >
              <div
                class="max-w-3xl rounded-2xl px-4 py-3 text-sm leading-relaxed"
                [class]="
                  msg.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-800'
                "
              >
                <div class="whitespace-pre-wrap break-words">{{ msg.content }}</div>

                @if (msg.role === 'assistant') {
                  <div class="mt-3 pt-2 border-t border-slate-200/80 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      (click)="saveReplyToDocs(msg.content)"
                      class="text-xs font-medium text-blue-700 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <mat-icon class="text-[15px]">post_add</mat-icon>
                      <span>Agregar a Documentación</span>
                    </button>
                    <button
                      type="button"
                      (click)="saveReplyToNotes(msg.content)"
                      class="text-xs font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
                    >
                      <mat-icon class="text-[15px]">sticky_note_2</mat-icon>
                      <span>Guardar como Nota</span>
                    </button>
                  </div>
                }
              </div>
            </div>
          }
        }

        @if (isThinking()) {
          <div class="flex justify-start">
            <div class="rounded-2xl px-4 py-3 bg-slate-50 border border-slate-200 text-xs text-slate-500 flex items-center gap-2">
              <mat-icon class="text-blue-600 text-[18px] animate-spin">autorenew</mat-icon>
              <span>Analizando documentación y endpoints del proyecto...</span>
            </div>
          </div>
        }

        @if (chatError()) {
          <div class="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
            <mat-icon class="text-red-600 text-[18px] shrink-0">error_outline</mat-icon>
            <span>{{ chatError() }}</span>
          </div>
        }
      </div>

      <!-- Prompt Input Footer -->
      <form (submit)="submitMessage($event)" class="p-4 border-t border-slate-200 bg-white flex items-end gap-3">
        <textarea
          rows="2"
          [value]="draftInput()"
          (input)="draftInput.set(asValue($event))"
          (keydown.enter)="handleEnter($event)"
          placeholder="Pregunta sobre los endpoints, arquitectura, errores o pide generar documentación..."
          class="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
        ></textarea>
        <button
          type="submit"
          [disabled]="isThinking() || !draftInput().trim()"
          class="py-2.5 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <mat-icon class="text-[18px]">send</mat-icon>
          <span>Enviar</span>
        </button>
      </form>
    </div>
  `,
})
export class AiChat {
  readonly store = inject(WorkspaceStore);

  readonly draftInput = signal('');
  readonly isThinking = signal(false);
  readonly chatError = signal<string | null>(null);

  readonly starterPrompts = [
    'Resume la arquitectura y los endpoints principales de este proyecto.',
    'Revisa si falta algún encabezado, código de respuesta o detalle en la documentación.',
    'Genera ejemplos de integración cURL para cada endpoint guardado.',
    'Propón casos de prueba funcionales y de error para las APIs actuales.',
  ];

  asValue(ev: Event): string {
    return (ev.target as HTMLTextAreaElement).value;
  }

  handleEnter(ev: Event): void {
    const keyEv = ev as KeyboardEvent;
    if (!keyEv.shiftKey) {
      keyEv.preventDefault();
      this.sendCurrent();
    }
  }

  submitMessage(ev: Event): void {
    ev.preventDefault();
    this.sendCurrent();
  }

  askPrompt(text: string): void {
    this.draftInput.set(text);
    this.sendCurrent();
  }

  private async sendCurrent(): Promise<void> {
    const msg = this.draftInput().trim();
    if (!msg || this.isThinking()) return;
    this.draftInput.set('');
    this.chatError.set(null);
    this.isThinking.set(true);
    try {
      await this.store.sendAiChat(msg);
    } catch (err: unknown) {
      const httpErr = err as { error?: { error?: string } };
      this.chatError.set(
        httpErr?.error?.error ?? 'No se pudo obtener respuesta del asistente IA.',
      );
    } finally {
      this.isThinking.set(false);
    }
  }

  async saveReplyToDocs(reply: string): Promise<void> {
    const project = this.store.activeProject();
    if (!project) return;
    const docs = this.store.docs();
    if (docs.length === 0) {
      await this.store.saveDocs([
        {
          id: `doc_${Date.now()}`,
          projectId: project.id,
          title: 'Análisis generado con IA',
          category: 'Documentación',
          content: reply,
          linkedApiIds: [],
          updatedAt: new Date().toISOString(),
        },
      ]);
    } else {
      await this.store.saveDocs(
        docs.map((d, idx) =>
          idx === 0 ? { ...d, content: `${d.content.trim()}\n\n${reply}` } : d,
        ),
      );
    }
    this.store.showNotice('Respuesta agregada a la Documentación.');
  }

  async saveReplyToNotes(reply: string): Promise<void> {
    const project = this.store.activeProject();
    if (!project) return;
    await this.store.saveNotes([
      {
        id: `note_${Date.now()}`,
        projectId: project.id,
        title: 'Nota desde Asistente IA',
        category: 'Asistente IA',
        content: reply,
        pinned: false,
        updatedAt: new Date().toISOString(),
      },
      ...this.store.notes(),
    ]);
    this.store.showNotice('Respuesta guardada en Notas.');
  }
}
