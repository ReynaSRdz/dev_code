import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import type { CredentialItem } from '../models/workspace.model';
import { WorkspaceStore } from '../services/workspace';

@Component({
  selector: 'app-credentials-vault',
  imports: [ReactiveFormsModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-4">
      <!-- Top Controls -->
      <div class="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-base font-semibold text-slate-900">Credenciales de ejemplo</h2>
          <p class="text-xs text-slate-500 mt-0.5">
            Demo local: usa valores ficticios. No guardes credenciales reales; se almacenan en este navegador sin cifrar.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <div class="flex p-0.5 bg-slate-100 rounded-lg">
            @for (env of environments; track env) {
              <button
                type="button"
                (click)="envFilter.set(env)"
                class="px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer"
                [class]="envFilter() === env ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'"
              >
                {{ env }}
              </button>
            }
          </div>

          <button
            type="button"
            (click)="openNewCredential()"
            class="py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <mat-icon class="text-[16px]">add</mat-icon>
            <span>Nueva credencial</span>
          </button>
        </div>
      </div>

      <!-- Create / Edit Credential Form -->
      @if (showForm()) {
        <div class="bg-white border border-blue-200 rounded-2xl p-5 shadow-sm">
          <div class="flex items-center justify-between mb-3">
            <h3 class="font-display text-sm font-semibold text-slate-900">
              {{ editingId() ? 'Editar credencial' : 'Guardar nueva credencial' }}
            </h3>
            <button type="button" (click)="showForm.set(false)" class="text-slate-400 hover:text-slate-700 cursor-pointer">
              <mat-icon class="text-[20px]">close</mat-icon>
            </button>
          </div>

          <form [formGroup]="credForm" (ngSubmit)="submitCred()" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label for="cred-name" class="block text-xs font-medium text-slate-700 mb-1">Nombre identificador</label>
              <input
                id="cred-name"
                type="text"
                formControlName="name"
                placeholder="Ej. Stripe Production Key"
                class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>

            <div>
              <label for="cred-kind" class="block text-xs font-medium text-slate-700 mb-1">Tipo</label>
              <select id="cred-kind" formControlName="kind" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white">
                <option value="API Key">API Key</option>
                <option value="Token Bearer">Token Bearer</option>
                <option value="Base de Datos">Base de Datos</option>
                <option value="OAuth / Secreto">OAuth / Secreto</option>
                <option value="Variable Entorno">Variable Entorno</option>
              </select>
            </div>

            <div>
              <label for="cred-env" class="block text-xs font-medium text-slate-700 mb-1">Entorno</label>
              <select id="cred-env" formControlName="environment" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white">
                <option value="Desarrollo">Desarrollo</option>
                <option value="Staging">Staging</option>
                <option value="Producción">Producción</option>
              </select>
            </div>

            <div>
              <label for="cred-user" class="block text-xs font-medium text-slate-700 mb-1">Usuario / Header / Clave</label>
              <input
                id="cred-user"
                type="text"
                formControlName="usernameOrKey"
                placeholder="X-API-Key o db_admin"
                class="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono text-xs"
              />
            </div>

            <div class="sm:col-span-2">
              <label for="cred-secret" class="block text-xs font-medium text-slate-700 mb-1">Valor secreto</label>
              <input
                id="cred-secret"
                type="password"
                formControlName="secretValue"
                placeholder="Pega aquí la llave o contraseña"
                class="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono text-xs"
              />
            </div>

            <div class="sm:col-span-2 lg:col-span-3">
              <label for="cred-notes" class="block text-xs font-medium text-slate-700 mb-1">Notas de uso</label>
              <input
                id="cred-notes"
                type="text"
                formControlName="notes"
                placeholder="Dónde se utiliza, fecha de rotación..."
                class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>

            <div class="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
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
                Guardar credencial
              </button>
            </div>
          </form>
        </div>
      }

      <!-- Credentials Table -->
      <div class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                <th class="py-3 px-4">Credencial</th>
                <th class="py-3 px-4">Entorno · Tipo</th>
                <th class="py-3 px-4">Clave / Usuario</th>
                <th class="py-3 px-4">Valor secreto</th>
                <th class="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 text-xs">
              @for (item of filteredCreds(); track item.id) {
                <tr class="hover:bg-slate-50/60">
                  <td class="py-3 px-4">
                    <p class="font-semibold text-slate-900">{{ item.name }}</p>
                    @if (item.notes) {
                      <p class="text-[11px] text-slate-500 mt-0.5">{{ item.notes }}</p>
                    }
                  </td>
                  <td class="py-3 px-4 text-slate-600">
                    <span>{{ item.environment }}</span>
                    <span class="mx-1.5 text-slate-300">·</span>
                    <span>{{ item.kind }}</span>
                  </td>
                  <td class="py-3 px-4 font-mono text-slate-700">
                    {{ item.usernameOrKey || '—' }}
                  </td>
                  <td class="py-3 px-4 font-mono text-slate-800">
                    @if (isRevealed(item.id)) {
                      <span class="break-all">{{ item.secretValue }}</span>
                    } @else {
                      <span class="tracking-widest text-slate-400">••••••••••••</span>
                    }
                  </td>
                  <td class="py-3 px-4 text-right">
                    <div class="inline-flex items-center gap-1">
                      <button
                        type="button"
                        (click)="toggleReveal(item.id)"
                        class="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
                        aria-label="Mostrar u ocultar secreto"
                      >
                        <mat-icon class="text-[17px]">{{ isRevealed(item.id) ? 'visibility_off' : 'visibility' }}</mat-icon>
                      </button>
                      <button
                        type="button"
                        (click)="copySecret(item.secretValue)"
                        class="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
                        aria-label="Copiar secreto"
                      >
                        <mat-icon class="text-[17px]">content_copy</mat-icon>
                      </button>
                      <button
                        type="button"
                        (click)="editCred(item)"
                        class="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 cursor-pointer"
                        aria-label="Editar credencial"
                      >
                        <mat-icon class="text-[17px]">edit</mat-icon>
                      </button>
                      <button
                        type="button"
                        (click)="deleteCred(item.id)"
                        class="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        aria-label="Eliminar credencial"
                      >
                        <mat-icon class="text-[17px]">delete_outline</mat-icon>
                      </button>
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="py-12 text-center text-slate-500">
                    No hay credenciales guardadas en esta vista.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class CredentialsVault {
  readonly store = inject(WorkspaceStore);
  private readonly fb = inject(FormBuilder);

  readonly environments = ['Todos', 'Desarrollo', 'Staging', 'Producción'] as const;
  readonly envFilter = signal<(typeof this.environments)[number]>('Todos');
  readonly showForm = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly revealedIds = signal<Set<string>>(new Set());

  readonly filteredCreds = computed(() => {
    const env = this.envFilter();
    const list = this.store.credentials();
    if (env === 'Todos') return list;
    return list.filter((c) => c.environment === env);
  });

  readonly credForm = this.fb.nonNullable.group({
    name: ['', Validators.required],
    kind: ['API Key' as CredentialItem['kind']],
    environment: ['Desarrollo' as CredentialItem['environment']],
    usernameOrKey: [''],
    secretValue: ['', Validators.required],
    notes: [''],
  });

  isRevealed(id: string): boolean {
    return this.revealedIds().has(id);
  }

  toggleReveal(id: string): void {
    this.revealedIds.update((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  openNewCredential(): void {
    this.editingId.set(null);
    this.credForm.reset({
      name: '',
      kind: 'API Key',
      environment: 'Desarrollo',
      usernameOrKey: '',
      secretValue: '',
      notes: '',
    });
    this.showForm.set(true);
  }

  editCred(item: CredentialItem): void {
    this.editingId.set(item.id);
    this.credForm.setValue({
      name: item.name,
      kind: item.kind,
      environment: item.environment,
      usernameOrKey: item.usernameOrKey,
      secretValue: item.secretValue,
      notes: item.notes,
    });
    this.showForm.set(true);
  }

  async submitCred(): Promise<void> {
    const project = this.store.activeProject();
    if (!project || this.credForm.invalid) return;
    const raw = this.credForm.getRawValue();
    const editId = this.editingId();

    if (editId) {
      const next = this.store.credentials().map((c) =>
        c.id === editId ? { ...c, ...raw, updatedAt: new Date().toISOString() } : c,
      );
      await this.store.saveCredentials(next);
      this.store.showNotice('Credencial actualizada.');
    } else {
      const created: CredentialItem = {
        id: `cred_${Date.now()}`,
        projectId: project.id,
        ...raw,
        updatedAt: new Date().toISOString(),
      };
      await this.store.saveCredentials([...this.store.credentials(), created]);
      this.store.showNotice('Credencial guardada en la bóveda.');
    }
    this.showForm.set(false);
  }

  async deleteCred(id: string): Promise<void> {
    await this.store.saveCredentials(this.store.credentials().filter((c) => c.id !== id));
    this.store.showNotice('Credencial eliminada.');
  }

  async copySecret(val: string): Promise<void> {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(val);
      this.store.showNotice('Valor copiado al portapapeles.');
    }
  }
}
