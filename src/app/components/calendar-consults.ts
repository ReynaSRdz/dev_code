import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import type { CalendarEvent } from '../models/workspace.model';
import { WorkspaceStore } from '../services/workspace';

interface DayCell {
  isoDate: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  events: CalendarEvent[];
}

@Component({
  selector: 'app-calendar-consults',
  imports: [ReactiveFormsModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <!-- Monthly Grid -->
      <div class="xl:col-span-8 bg-white border border-slate-200 rounded-2xl p-5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 class="font-display text-base font-semibold text-slate-900 capitalize">
              {{ monthTitle() }}
            </h2>
            <p class="text-xs text-slate-500">
              Agenda consultas técnicas, revisiones de API y exporta directo a Google Calendar o Gmail.
            </p>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <button
              type="button"
              (click)="shiftMonth(-1)"
              class="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
              aria-label="Mes anterior"
            >
              <mat-icon class="text-[18px]">chevron_left</mat-icon>
            </button>
            <button
              type="button"
              (click)="goToday()"
              class="py-1.5 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
            >
              Hoy
            </button>
            <button
              type="button"
              (click)="shiftMonth(1)"
              class="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
              aria-label="Mes siguiente"
            >
              <mat-icon class="text-[18px]">chevron_right</mat-icon>
            </button>
            <button
              type="button"
              (click)="openNewEvent(selectedDate())"
              class="py-2 px-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <mat-icon class="text-[16px]">event</mat-icon>
              <span>Nueva consulta</span>
            </button>
          </div>
        </div>

        <div class="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-500 pb-2">
          <span>Lun</span>
          <span>Mar</span>
          <span>Mié</span>
          <span>Jue</span>
          <span>Vie</span>
          <span>Sáb</span>
          <span>Dom</span>
        </div>

        <div class="grid grid-cols-7 gap-1">
          @for (cell of calendarCells(); track cell.isoDate) {
            <button
              type="button"
              (click)="selectedDate.set(cell.isoDate)"
              class="min-h-[84px] p-1.5 rounded-xl border text-left flex flex-col justify-between transition-colors cursor-pointer"
              [class]="
                selectedDate() === cell.isoDate
                  ? 'border-blue-600 bg-blue-50/60'
                  : cell.inCurrentMonth
                    ? 'border-slate-100 bg-white hover:border-slate-300'
                    : 'border-transparent bg-slate-50/70 text-slate-400'
              "
            >
              <span
                class="text-xs font-mono tabular-nums"
                [class]="cell.isoDate === todayIso ? 'font-bold text-blue-700' : ''"
              >
                {{ cell.dayNumber }}
              </span>

              <div class="space-y-1 w-full">
                @for (ev of cell.events.slice(0, 2); track ev.id) {
                  <div class="px-1.5 py-0.5 rounded bg-blue-600 text-white text-[10px] truncate">
                    {{ ev.startTime }} {{ ev.title }}
                  </div>
                }
                @if (cell.events.length > 2) {
                  <span class="text-[10px] text-blue-700 font-medium">+{{ cell.events.length - 2 }} más</span>
                }
              </div>
            </button>
          }
        </div>
      </div>

      <!-- Right Agenda & Event Editor -->
      <div class="xl:col-span-4 space-y-4">
        @if (showForm()) {
          <div class="bg-white border border-blue-200 rounded-2xl p-5 shadow-sm">
            <div class="flex items-center justify-between mb-3">
              <h3 class="font-display text-sm font-semibold text-slate-900">
                {{ editingId() ? 'Editar consulta' : 'Agendar consulta' }}
              </h3>
              <button type="button" (click)="showForm.set(false)" class="text-slate-400 hover:text-slate-700 cursor-pointer">
                <mat-icon class="text-[20px]">close</mat-icon>
              </button>
            </div>

            <form [formGroup]="eventForm" (ngSubmit)="submitEvent()" class="space-y-3">
              <div>
                <label for="evt-title" class="block text-xs font-medium text-slate-700 mb-1">Título</label>
                <input
                  id="evt-title"
                  type="text"
                  formControlName="title"
                  placeholder="Revisión de API / Consulta técnica"
                  class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>

              <div class="grid grid-cols-3 gap-2">
                <div>
                  <label for="evt-date" class="block text-xs font-medium text-slate-700 mb-1">Fecha</label>
                  <input id="evt-date" type="date" formControlName="date" class="w-full px-2 py-2 rounded-xl border border-slate-200 text-xs" />
                </div>
                <div>
                  <label for="evt-start" class="block text-xs font-medium text-slate-700 mb-1">Inicio</label>
                  <input id="evt-start" type="time" formControlName="startTime" class="w-full px-2 py-2 rounded-xl border border-slate-200 text-xs" />
                </div>
                <div>
                  <label for="evt-end" class="block text-xs font-medium text-slate-700 mb-1">Fin</label>
                  <input id="evt-end" type="time" formControlName="endTime" class="w-full px-2 py-2 rounded-xl border border-slate-200 text-xs" />
                </div>
              </div>

              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label for="evt-type" class="block text-xs font-medium text-slate-700 mb-1">Tipo</label>
                  <select id="evt-type" formControlName="eventType" class="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs bg-white">
                    <option value="Consulta">Consulta</option>
                    <option value="Revisión API">Revisión API</option>
                    <option value="Sprint">Sprint</option>
                    <option value="Despliegue">Despliegue</option>
                  </select>
                </div>
                <div>
                  <label for="evt-api" class="block text-xs font-medium text-slate-700 mb-1">Endpoint vinculado</label>
                  <select id="evt-api" formControlName="linkedApiId" class="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs bg-white">
                    <option value="">Ninguno</option>
                    @for (ep of store.apis(); track ep.id) {
                      <option [value]="ep.id">{{ ep.method }} {{ ep.name }}</option>
                    }
                  </select>
                </div>
              </div>

              <div>
                <label for="evt-email" class="block text-xs font-medium text-slate-700 mb-1">Correo invitado (Gmail)</label>
                <input
                  id="evt-email"
                  type="email"
                  formControlName="attendeeEmail"
                  placeholder="colega@gmail.com"
                  class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>

              <div>
                <label for="evt-notes" class="block text-xs font-medium text-slate-700 mb-1">Notas de la consulta</label>
                <textarea id="evt-notes" rows="2" formControlName="notes" class="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"></textarea>
              </div>

              <div class="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  (click)="showForm.set(false)"
                  class="py-2 px-3 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  class="py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium cursor-pointer"
                >
                  Guardar evento
                </button>
              </div>
            </form>
          </div>
        }

        <div class="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="font-display text-sm font-semibold text-slate-900">
                Agenda del {{ selectedDate() }}
              </h3>
              <p class="text-xs text-slate-500 tabular-nums">{{ eventsOnSelectedDate().length }} evento(s)</p>
            </div>
            <button
              type="button"
              (click)="openNewEvent(selectedDate())"
              class="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
            >
              + Agregar aquí
            </button>
          </div>

          <div class="space-y-3">
            @for (evt of eventsOnSelectedDate(); track evt.id) {
              <div class="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <p class="text-xs font-semibold text-slate-900">{{ evt.title }}</p>
                    <p class="text-[11px] text-slate-500 tabular-nums mt-0.5">
                      {{ evt.startTime }} - {{ evt.endTime }} · {{ evt.eventType }}
                    </p>
                  </div>
                  <div class="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      (click)="editEvent(evt)"
                      class="p-1 text-slate-400 hover:text-blue-700 cursor-pointer"
                      aria-label="Editar evento"
                    >
                      <mat-icon class="text-[16px]">edit</mat-icon>
                    </button>
                    <button
                      type="button"
                      (click)="deleteEvent(evt.id)"
                      class="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                      aria-label="Eliminar evento"
                    >
                      <mat-icon class="text-[16px]">delete_outline</mat-icon>
                    </button>
                  </div>
                </div>

                @if (evt.notes) {
                  <p class="text-xs text-slate-600">{{ evt.notes }}</p>
                }

                <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70">
                  <button
                    type="button"
                    (click)="downloadIcs(evt)"
                    class="py-1 px-2.5 rounded-lg bg-white border border-slate-200 hover:border-blue-300 text-[11px] font-medium text-slate-700 flex items-center gap-1 cursor-pointer"
                  >
                    <mat-icon class="text-[14px]">download</mat-icon>
                    <span>Archivo .ICS</span>
                  </button>
                  <a
                    [href]="googleCalendarUrl(evt)"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="py-1 px-2.5 rounded-lg bg-blue-50 border border-blue-200 hover:bg-blue-100 text-[11px] font-medium text-blue-700 flex items-center gap-1"
                  >
                    <mat-icon class="text-[14px]">open_in_new</mat-icon>
                    <span>Google Calendar</span>
                  </a>
                  <a
                    [href]="gmailComposeUrl(evt)"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="py-1 px-2.5 rounded-lg bg-white border border-slate-200 hover:border-blue-300 text-[11px] font-medium text-slate-700 flex items-center gap-1"
                  >
                    <mat-icon class="text-[14px]">mail</mat-icon>
                    <span>Enviar por Gmail</span>
                  </a>
                </div>
              </div>
            } @empty {
              <p class="text-xs text-slate-500 py-6 text-center">
                No hay consultas agendadas para este día.
              </p>
            }
          </div>
        </div>
      </div>
    </div>
  `,
})
export class CalendarConsults {
  readonly store = inject(WorkspaceStore);
  private readonly fb = inject(FormBuilder);

  readonly todayIso = new Date().toISOString().slice(0, 10);
  readonly currentYear = signal(new Date().getFullYear());
  readonly currentMonth = signal(new Date().getMonth()); // 0-11
  readonly selectedDate = signal(this.todayIso);
  readonly showForm = signal(false);
  readonly editingId = signal<string | null>(null);

  readonly monthTitle = computed(() => {
    const d = new Date(this.currentYear(), this.currentMonth(), 1);
    return new Intl.DateTimeFormat('es-MX', { month: 'long', year: 'numeric' }).format(d);
  });

  readonly calendarCells = computed<DayCell[]>(() => {
    const year = this.currentYear();
    const month = this.currentMonth();
    const firstDay = new Date(year, month, 1);
    // Monday-first offset (0=Mon .. 6=Sun)
    const startOffset = (firstDay.getDay() + 6) % 7;
    const gridStart = new Date(year, month, 1 - startOffset);

    const allEvents = this.store.events();
    const cells: DayCell[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      const isoDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      cells.push({
        isoDate,
        dayNumber: d.getDate(),
        inCurrentMonth: d.getMonth() === month,
        events: allEvents.filter((e) => e.date === isoDate),
      });
    }
    return cells;
  });

  readonly eventsOnSelectedDate = computed(() => {
    const date = this.selectedDate();
    return this.store
      .events()
      .filter((e) => e.date === date)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  });

  readonly eventForm = this.fb.nonNullable.group({
    title: ['', Validators.required],
    date: [this.todayIso, Validators.required],
    startTime: ['10:00', Validators.required],
    endTime: ['11:00', Validators.required],
    eventType: ['Consulta' as CalendarEvent['eventType']],
    attendeeEmail: [''],
    linkedApiId: [''],
    notes: [''],
  });

  shiftMonth(delta: number): void {
    const next = new Date(this.currentYear(), this.currentMonth() + delta, 1);
    this.currentYear.set(next.getFullYear());
    this.currentMonth.set(next.getMonth());
  }

  goToday(): void {
    const now = new Date();
    this.currentYear.set(now.getFullYear());
    this.currentMonth.set(now.getMonth());
    this.selectedDate.set(this.todayIso);
  }

  openNewEvent(date: string): void {
    this.editingId.set(null);
    this.eventForm.reset({
      title: '',
      date,
      startTime: '10:00',
      endTime: '11:00',
      eventType: 'Consulta',
      attendeeEmail: '',
      linkedApiId: '',
      notes: '',
    });
    this.showForm.set(true);
  }

  editEvent(evt: CalendarEvent): void {
    this.editingId.set(evt.id);
    this.eventForm.setValue({
      title: evt.title,
      date: evt.date,
      startTime: evt.startTime,
      endTime: evt.endTime,
      eventType: evt.eventType,
      attendeeEmail: evt.attendeeEmail,
      linkedApiId: evt.linkedApiId ?? '',
      notes: evt.notes,
    });
    this.showForm.set(true);
  }

  async submitEvent(): Promise<void> {
    const project = this.store.activeProject();
    if (!project || this.eventForm.invalid) return;
    const raw = this.eventForm.getRawValue();
    const editId = this.editingId();

    if (editId) {
      const next = this.store.events().map((e) =>
        e.id === editId ? { ...e, ...raw, updatedAt: new Date().toISOString() } : e,
      );
      await this.store.saveEvents(next);
      this.store.showNotice('Consulta actualizada.');
    } else {
      const created: CalendarEvent = {
        id: `evt_${Date.now()}`,
        projectId: project.id,
        ...raw,
        updatedAt: new Date().toISOString(),
      };
      await this.store.saveEvents([...this.store.events(), created]);
      this.selectedDate.set(raw.date);
      this.store.showNotice('Consulta agendada.');
    }
    this.showForm.set(false);
  }

  async deleteEvent(id: string): Promise<void> {
    await this.store.saveEvents(this.store.events().filter((e) => e.id !== id));
    this.store.showNotice('Consulta eliminada.');
  }

  private compactDateTime(date: string, time: string): string {
    const cleanDate = date.replace(/-/g, '');
    const cleanTime = `${time.replace(/:/g, '')}00`;
    return `${cleanDate}T${cleanTime}`;
  }

  googleCalendarUrl(evt: CalendarEvent): string {
    const dates = `${this.compactDateTime(evt.date, evt.startTime)}/${this.compactDateTime(evt.date, evt.endTime)}`;
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: evt.title,
      dates,
      details: evt.notes || `Consulta del proyecto ${this.store.activeProject()?.name ?? ''}`,
    });
    if (evt.attendeeEmail) {
      params.set('add', evt.attendeeEmail);
    }
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  }

  gmailComposeUrl(evt: CalendarEvent): string {
    const params = new URLSearchParams({
      view: 'cm',
      fs: '1',
      to: evt.attendeeEmail || '',
      su: `Invitación: ${evt.title} (${evt.date} ${evt.startTime})`,
      body: `Hola,\n\nTe comparto los detalles de la sesión "${evt.title}":\nFecha: ${evt.date}\nHorario: ${evt.startTime} - ${evt.endTime}\nProyecto: ${this.store.activeProject()?.name ?? ''}\n\nNotas:\n${evt.notes || 'Sin notas adicionales.'}`,
    });
    return `https://mail.google.com/mail/?${params.toString()}`;
  }

  downloadIcs(evt: CalendarEvent): void {
    const start = this.compactDateTime(evt.date, evt.startTime);
    const end = this.compactDateTime(evt.date, evt.endTime);
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//DevCore//Consultas//ES',
      'BEGIN:VEVENT',
      `UID:${evt.id}@devcore.local`,
      `DTSTAMP:${start}Z`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:${evt.title}`,
      `DESCRIPTION:${(evt.notes || '').replace(/\n/g, '\\n')}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${evt.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'consulta'}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
