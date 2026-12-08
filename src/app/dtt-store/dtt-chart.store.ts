import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { catchError, finalize, of } from 'rxjs';
import { DTT_API_ENDPOINTS } from './dtt-storage.config';
import { DttPaletteBlock } from './dtt.model';

@Injectable({ providedIn: 'root' })
export class DttChartStore {
  private readonly http = inject(HttpClient);

  private readonly _chartItems = signal<DttPaletteBlock[]>([]);
  private readonly _isLoading = signal(false);
  private readonly _error = signal<string | null>(null);

  readonly chartItems = this._chartItems.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly error = this._error.asReadonly();

  constructor() {
    this.loadChartsFromApi();
  }

  loadChartsFromApi(): void {
    this._isLoading.set(true);
    this._error.set(null);

    this.http
      .get<DttPaletteBlock[]>(DTT_API_ENDPOINTS.charts)
      .pipe(
        catchError(() => {
          this._error.set('Failed to load chart catalog from API.');
          return of(null);
        }),
        finalize(() => this._isLoading.set(false))
      )
      .subscribe((items) => {
        if (items) {
          this._chartItems.set(items);
        }
      });
  }

  addChartItem(item: DttPaletteBlock): void {
    this._chartItems.update((list) => [item, ...list]);
  }

  removeChartItem(id: string): void {
    this._chartItems.update((list) => list.filter((c) => c.id !== id));
  }
}
