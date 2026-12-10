import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AuthScreen } from './components/auth-screen';
import { WorkspaceShell } from './components/workspace-shell';
import { WorkspaceStore } from './services/workspace';

@Component({
  selector: 'app-root',
  imports: [AuthScreen, WorkspaceShell],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  readonly store = inject(WorkspaceStore);
}
