import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideIonicAngular } from '@ionic/angular';

import { environment } from '../../environments/environment';

import { TasksPage } from './tasks.page';

describe('TasksPage', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideIonicAngular(), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  it('loads tasks from the API', () => {
    const fixture = TestBed.createComponent(TasksPage);
    http.expectOne(`${environment.apiUrl}/tasks`).flush([
      { id: 1, title: 'First', isDone: false, createdAt: '' },
      { id: 2, title: 'Second', isDone: true, createdAt: '' },
    ]);

    const page = fixture.componentInstance;
    expect(page.tasks().length).toBe(2);
    expect(page.remaining()).toBe(1);

    page.setFilter('done');
    expect(page.visibleTasks().map((t) => t.id)).toEqual([2]);
  });

  afterEach(() => http.verify());
});
