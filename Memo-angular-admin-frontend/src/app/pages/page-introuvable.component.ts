import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-page-introuvable',
  imports: [RouterLink],
  templateUrl: './page-introuvable.component.html',
  styleUrl: './page-introuvable.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageIntrouvableComponent {}
