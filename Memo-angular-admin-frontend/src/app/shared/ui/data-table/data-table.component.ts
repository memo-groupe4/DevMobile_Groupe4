import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { DataTableColumn, SortChangeEvent } from './data-table.types';

@Component({
  selector: 'app-data-table',
  imports: [NgTemplateOutlet],
  templateUrl: './data-table.component.html',
  styleUrl: './data-table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataTableComponent<T = Record<string, unknown>> {
  readonly columns = input<DataTableColumn<T>[]>([]);
  readonly rows = input<T[]>([]);
  readonly loading = input<boolean>(false);
  readonly emptyMessage = input<string>('Aucune donnée disponible');

  readonly sortChange = output<SortChangeEvent>();
  readonly rowClick = output<T>();

  protected readonly sortKey = signal<string | null>(null);
  protected readonly sortDirection = signal<'asc' | 'desc'>('asc');

  protected readonly hasRowClick = true;

  protected toggleSort(key: string): void {
    let nextDir: 'asc' | 'desc' = 'asc';
    if (this.sortKey() === key) {
      nextDir = this.sortDirection() === 'asc' ? 'desc' : 'asc';
    }
    this.sortKey.set(key);
    this.sortDirection.set(nextDir);
    this.sortChange.emit({ key, direction: nextDir });
  }

  protected getAriaSort(col: DataTableColumn<T>): 'ascending' | 'descending' | 'none' | null {
    if (!col.sortable) {
      return null;
    }
    if (this.sortKey() !== col.key) {
      return 'none';
    }
    return this.sortDirection() === 'asc' ? 'ascending' : 'descending';
  }

  protected getCellValue(row: T, key: string): unknown {
    if (typeof row === 'object' && row !== null) {
      return (row as Record<string, unknown>)[key];
    }
    return '';
  }

  protected onRowClick(row: T): void {
    this.rowClick.emit(row);
  }
}
