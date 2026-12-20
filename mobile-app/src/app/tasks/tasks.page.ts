import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonButton,
  IonCheckbox,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
  IonLabel,
  IonList,
  IonNote,
  IonRefresher,
  IonRefresherContent,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { add, trash } from 'ionicons/icons';

import type { TaskItem } from '../services/task.service';
import { TaskService } from '../services/task.service';

type Filter = 'all' | 'active' | 'done';

@Component({
  selector: 'app-tasks',
  templateUrl: 'tasks.page.html',
  styleUrls: ['tasks.page.scss'],
  imports: [
    FormsModule,
    IonButton,
    IonCheckbox,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonItem,
    IonItemOption,
    IonItemOptions,
    IonItemSliding,
    IonLabel,
    IonList,
    IonNote,
    IonRefresher,
    IonRefresherContent,
    IonSegment,
    IonSegmentButton,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class TasksPage {
  private readonly taskService = inject(TaskService);
  private readonly toastCtrl = inject(ToastController);

  readonly tasks = signal<TaskItem[]>([]);
  readonly loading = signal(true);
  readonly filter = signal<Filter>('all');
  newTitle = '';

  readonly visibleTasks = computed(() => {
    const f = this.filter();
    return this.tasks().filter((t) => f === 'all' || (f === 'done' ? t.isDone : !t.isDone));
  });
  readonly remaining = computed(() => this.tasks().filter((t) => !t.isDone).length);

  constructor() {
    addIcons({ add, trash });
    this.load();
  }

  load(done?: () => void): void {
    this.taskService.getAll().subscribe({
      next: (items) => {
        this.tasks.set(items);
        this.loading.set(false);
        done?.();
      },
      error: () => {
        this.loading.set(false);
        done?.();
        this.showError('Could not reach the API. Is the .NET backend running?');
      },
    });
  }

  refresh(event: CustomEvent): void {
    this.load(() => (event.target as HTMLIonRefresherElement).complete());
  }

  setFilter(value: unknown): void {
    this.filter.set((value as Filter) ?? 'all');
  }

  addTask(): void {
    const title = this.newTitle.trim();
    if (!title) return;
    this.taskService.create(title).subscribe({
      next: (item) => {
        this.tasks.update((list) => [...list, item]);
        this.newTitle = '';
      },
      error: () => this.showError('Could not add the task.'),
    });
  }

  toggle(task: TaskItem): void {
    this.taskService.update(task.id, { isDone: !task.isDone }).subscribe({
      next: (updated) => this.tasks.update((list) => list.map((t) => (t.id === updated.id ? updated : t))),
      error: () => this.showError('Could not update the task.'),
    });
  }

  remove(task: TaskItem): void {
    this.taskService.delete(task.id).subscribe({
      next: () => this.tasks.update((list) => list.filter((t) => t.id !== task.id)),
      error: () => this.showError('Could not delete the task.'),
    });
  }

  private async showError(message: string): Promise<void> {
    const toast = await this.toastCtrl.create({ message, duration: 3000, color: 'danger', position: 'top' });
    await toast.present();
  }
}
