import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
} from '@angular/core';
import { LiveAnnouncer } from '@angular/cdk/a11y';
import { ToastService } from './toast.service';

@Component({
  selector: 'app-toast',
  templateUrl: './toast.component.html',
  styleUrl: './toast.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastComponent {
  protected readonly toastService = inject(ToastService);
  private readonly liveAnnouncer = inject(LiveAnnouncer);
  private readonly announcedIds = new Set<string>();

  constructor() {
    effect(() => {
      const toasts = this.toastService.toasts();
      for (const toast of toasts) {
        if (!this.announcedIds.has(toast.id)) {
          this.announcedIds.add(toast.id);
          this.liveAnnouncer.announce(
            toast.message,
            toast.type === 'error' ? 'assertive' : 'polite',
          );
        }
      }
    });
  }
}
