import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { WorkspaceStore } from '../services/workspace';

@Component({
  selector: 'app-auth-screen',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      <section class="lg:w-5/12 bg-slate-900 text-white p-8 lg:p-12 flex flex-col justify-between relative overflow-hidden">
        <div
          class="pointer-events-none absolute inset-0 opacity-20"
          style="background-image: radial-gradient(circle at 20% 20%, #3b82f6 0%, transparent 48%), radial-gradient(circle at 85% 80%, #1d4ed8 0%, transparent 52%);"
        ></div>

        <div class="relative z-10">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center shadow-sm">
              <mat-icon class="text-white">layers</mat-icon>
            </div>
            <span class="font-display text-xl font-semibold tracking-tight text-white">DevCore</span>
          </div>

          <h1 class="font-display text-3xl lg:text-4xl font-semibold tracking-tight text-white mt-12 leading-tight [text-wrap:balance]">
            Tu centro de ingeniería ordenado por proyecto
          </h1>
          <p class="mt-4 text-slate-300 text-base leading-relaxed max-w-md">
            Explora una demo interactiva para gestionar APIs, documentación, diagramas, tareas y consultas desde un solo espacio.
          </p>
        </div>

        <div class="relative z-10 mt-10 grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-white/10 pt-8">
          <div class="flex items-start gap-3">
            <mat-icon class="text-blue-400 shrink-0 mt-0.5">api</mat-icon>
            <div>
              <p class="text-sm font-medium text-white">APIs y documentación</p>
              <p class="text-xs text-slate-400 mt-0.5">Organiza endpoints y contratos técnicos.</p>
            </div>
          </div>
          <div class="flex items-start gap-3">
            <mat-icon class="text-blue-400 shrink-0 mt-0.5">account_tree</mat-icon>
            <div>
              <p class="text-sm font-medium text-white">Diagramas y Kanban</p>
              <p class="text-xs text-slate-400 mt-0.5">Visualiza arquitectura y tareas.</p>
            </div>
          </div>
          <div class="flex items-start gap-3">
            <mat-icon class="text-blue-400 shrink-0 mt-0.5">calendar_month</mat-icon>
            <div>
              <p class="text-sm font-medium text-white">Calendario y notas</p>
              <p class="text-xs text-slate-400 mt-0.5">Mantén el contexto de cada proyecto.</p>
            </div>
          </div>
          <div class="flex items-start gap-3">
            <mat-icon class="text-blue-400 shrink-0 mt-0.5">devices</mat-icon>
            <div>
              <p class="text-sm font-medium text-white">Demo sin registro</p>
              <p class="text-xs text-slate-400 mt-0.5">Los cambios se guardan solo en este navegador.</p>
            </div>
          </div>
        </div>
      </section>

      <section class="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div class="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
          <div class="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
            <mat-icon>rocket_launch</mat-icon>
          </div>
          <h2 class="font-display text-2xl font-semibold text-slate-900 mt-5">Explora DevCore</h2>
          <p class="text-sm text-slate-500 mt-2 leading-relaxed">
            Entra al espacio de ejemplo y prueba las herramientas. No necesitas crear una cuenta.
          </p>

          <button
            type="button"
            (click)="store.startDemo()"
            class="w-full mt-6 py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <mat-icon class="text-[18px]">arrow_forward</mat-icon>
            <span>Entrar a la demo</span>
          </button>

          <div class="mt-6 pt-5 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-500">
            <mat-icon class="text-blue-600 text-[16px] shrink-0">info</mat-icon>
            <span>Esta versión de portafolio no tiene cuentas ni backend. Los cambios se guardan localmente en tu navegador.</span>
          </div>
        </div>
      </section>
    </main>
  `,
})
export class AuthScreen {
  readonly store = inject(WorkspaceStore);
}
