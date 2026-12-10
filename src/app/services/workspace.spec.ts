import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { createDemoWorkspace } from './demo-workspace';
import { WorkspaceStore } from './workspace';

const storageKey = 'devcore-portfolio-demo-v1';

describe('WorkspaceStore demo mode', () => {
  beforeEach(() => {
    localStorage.removeItem(storageKey);
    TestBed.configureTestingModule({
      providers: [{ provide: PLATFORM_ID, useValue: 'browser' }],
    });
  });

  afterEach(() => {
    localStorage.removeItem(storageKey);
  });

  it('starts with sample project data and stores it in the browser', () => {
    const store = TestBed.inject(WorkspaceStore);

    store.startDemo();

    expect(store.user()?.email).toBe('demo@devcore.local');
    expect(store.activeProject()?.name).toBe('Portal Pagos Cloud');
    expect(store.apis().length).toBeGreaterThan(0);
    expect(localStorage.getItem(storageKey)).toContain('Portal Pagos Cloud');
  });

  it('restores a saved demo workspace from local storage', () => {
    const demo = createDemoWorkspace();
    demo.notes[0].title = 'Nota guardada';
    localStorage.setItem(storageKey, JSON.stringify(demo));

    const store = TestBed.inject(WorkspaceStore);

    expect(store.user()?.id).toBe('demo-user');
    expect(store.notes()[0].title).toBe('Nota guardada');
  });
});
