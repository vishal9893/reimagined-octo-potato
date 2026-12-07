import { Component, computed, input, output, signal } from '@angular/core';
import { AgGridAngular } from 'ag-grid-angular';
import {
  AllCommunityModule,
  ColDef,
  GridApi,
  GridReadyEvent,
  ModuleRegistry,
  RowClassRules,
  RowClickedEvent,
  colorSchemeDark,
  themeQuartz,
} from 'ag-grid-community';
import { formatMetricValue } from '../../../dtt-core/dtt-utils/dtt-widget-aggregators.util';
import { DttDataRow } from '../../../dtt-store/dtt.model';

ModuleRegistry.registerModules([AllCommunityModule]);

const LIGHT_AG_THEME = themeQuartz.withParams({
  backgroundColor: 'transparent',
  headerBackgroundColor: '#f8fafc',
  foregroundColor: '#0f172a',
  borderColor: '#e2e8f0',
  rowHoverColor: '#f1f5f9',
  selectedRowBackgroundColor: '#ecfeff',
  accentColor: '#20a7c9',
  fontFamily: 'inherit',
  fontSize: 12,
  headerFontSize: 12,
  spacing: 6,
});

const DARK_AG_THEME = themeQuartz.withPart(colorSchemeDark).withParams({
  backgroundColor: 'transparent',
  headerBackgroundColor: '#1e293b',
  foregroundColor: '#f1f5f9',
  borderColor: '#1f2937',
  rowHoverColor: '#263348',
  selectedRowBackgroundColor: '#083344',
  accentColor: '#38bdf8',
  fontFamily: 'inherit',
  fontSize: 12,
  headerFontSize: 12,
  spacing: 6,
});

function toHeaderTitle(name: string): string {
  return name
    .replace(/Pct$/, ' %')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^./, (ch) => ch.toUpperCase());
}

@Component({
  selector: 'dtt-ag-grid-widget',
  standalone: true,
  imports: [AgGridAngular],
  templateUrl: './dtt-ag-grid-widget.component.html',
  styleUrl: './dtt-ag-grid-widget.component.scss',
})
export class DttAgGridWidgetComponent {
  readonly rows = input.required<DttDataRow[]>();
  readonly columns = input.required<string[]>();
  readonly datasetColumns = input<{ name: string; type: 'string' | 'number' }[]>([]);
  readonly datasetLabel = input<string>('');
  readonly primaryMetric = input<string>('');
  readonly decimals = input<number | undefined>(undefined);
  readonly targetValue = input<number | undefined>(undefined);
  readonly targetDirection = input<'above' | 'below'>('above');
  readonly crossFilterDim = input<string>('');
  readonly crossFilterValue = input<string | null>(null);
  readonly themeMode = input<'light' | 'dark'>('light');

  readonly rowSelected = output<DttDataRow>();

  readonly quickFilter = signal('');
  readonly displayedCount = signal<number | null>(null);
  private gridApi: GridApi<DttDataRow> | null = null;

  readonly agTheme = computed(() =>
    this.themeMode() === 'dark' ? DARK_AG_THEME : LIGHT_AG_THEME
  );

  readonly defaultColDef: ColDef<DttDataRow> = {
    sortable: true,
    filter: true,
    resizable: true,
    flex: 1,
    minWidth: 105,
  };

  readonly paginationSizes = [10, 25, 50, 100];

  readonly colDefs = computed<ColDef<DttDataRow>[]>(() => {
    const colTypes = new Map(this.datasetColumns().map((c) => [c.name, c.type]));
    const metric = this.primaryMetric();
    const dec = this.decimals();
    const target = this.targetValue();
    const dir = this.targetDirection();

    return this.columns().map((colName) => {
      const isNum = colTypes.get(colName) === 'number';
      const def: ColDef<DttDataRow> = {
        field: colName,
        headerName: toHeaderTitle(colName),
        filter: isNum ? 'agNumberColumnFilter' : 'agTextColumnFilter',
        ...(isNum
          ? {
              type: 'rightAligned',
              valueFormatter: (p) =>
                typeof p.value === 'number'
                  ? formatMetricValue(p.value, colName, dec)
                  : p.value ?? '-',
            }
          : {}),
      };

      if (isNum && colName === metric && target !== undefined) {
        def.cellStyle = (p) => {
          if (typeof p.value !== 'number') return null;
          const good = dir === 'below' ? p.value <= target : p.value >= target;
          return {
            fontWeight: '700',
            color: good ? 'var(--status-success-text)' : 'var(--status-danger-text)',
            backgroundColor: good ? 'var(--status-success-soft)' : 'var(--status-danger-bg)',
          };
        };
      }
      return def;
    });
  });

  readonly rowClassRules = computed<RowClassRules<DttDataRow>>(() => {
    const dim = this.crossFilterDim();
    const val = this.crossFilterValue();
    return {
      'dtt-ag-cross-selected': (p) => !!dim && !!val && String(p.data?.[dim] ?? '') === val,
    };
  });

  onGridReady(event: GridReadyEvent<DttDataRow>) {
    this.gridApi = event.api;
    this.syncDisplayedCount();
  }

  onModelUpdated() {
    this.syncDisplayedCount();
  }

  onRowClicked(event: RowClickedEvent<DttDataRow>) {
    if (event.data) {
      this.rowSelected.emit(event.data);
    }
  }

  private syncDisplayedCount() {
    if (this.gridApi) {
      this.displayedCount.set(this.gridApi.getDisplayedRowCount());
    }
  }
}
