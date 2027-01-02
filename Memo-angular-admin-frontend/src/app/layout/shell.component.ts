import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SidebarComponent } from './sidebar/sidebar.component';
import { TopbarComponent } from './topbar/topbar.component';
import { BoutonChatbotComponent } from './bouton-chatbot/bouton-chatbot.component';
import { ToastComponent } from '@shared/ui/toast/toast.component';
import { LoadingOverlayComponent } from '@shared/ui/loading/loading-overlay.component';

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    SidebarComponent,
    TopbarComponent,
    BoutonChatbotComponent,
    ToastComponent,
    LoadingOverlayComponent,
  ],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellComponent {}
