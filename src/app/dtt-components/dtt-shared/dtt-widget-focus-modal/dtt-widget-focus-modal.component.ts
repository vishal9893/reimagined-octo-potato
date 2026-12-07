import { Component, ElementRef, input, output, viewChild } from '@angular/core';
import { exportWidgetAsPng } from '../../../dtt-core/dtt-utils/dtt-csv-export.util';
import { DttDataRow, DttDrillStep, LayoutProps, NodeType } from '../../../dtt-store/dtt.model';
import { DttWidgetRendererComponent } from '../../dtt-widget-renderer/dtt-widget-renderer.component';

@Component({
  selector: 'dtt-widget-focus-modal',
  standalone: true,
  imports: [DttWidgetRendererComponent],
  templateUrl: './dtt-widget-focus-modal.component.html',
  styleUrl: './dtt-widget-focus-modal.component.scss',
})
export class DttWidgetFocusModalComponent {
  readonly widgetId = input.required<string>();
  readonly nodeType = input.required<NodeType>();
  readonly layoutProps = input.required<LayoutProps>();
  readonly subtitleText = input<string>('Full-Screen Focus View · Esc to close');
  readonly isRefreshing = input<boolean>(false);
  readonly colorPalette = input<string | undefined>(undefined);
  readonly externalRows = input<DttDataRow[] | undefined>(undefined);
  readonly externalCrossFilter = input<{ dimension: string; value: string } | null | undefined>(undefined);
  readonly externalDrillSteps = input<DttDrillStep[] | undefined>(undefined);

  readonly closed = output<void>();
  readonly refreshClicked = output<void>();
  readonly csvExportClicked = output<void>();
  readonly crossFilterToggle = output<{ dimension: string; value: string }>();
  readonly drillPush = output<DttDrillStep>();
  readonly drillPop = output<number>();

  private readonly bodyRef = viewChild<ElementRef<HTMLElement>>('focusBody');

  onExportPng(): void {
    const props = this.layoutProps();
    const title = String(props?.label || this.widgetId());
    exportWidgetAsPng(this.bodyRef()?.nativeElement ?? null, title, title);
  }
}
