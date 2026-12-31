import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-acces-refuse-page',
  imports: [RouterLink],
  templateUrl: './acces-refuse-page.component.html',
  styleUrl: './acces-refuse-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccesRefusePageComponent {}
