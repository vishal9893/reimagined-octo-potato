import { InjectionToken, Injectable, inject, signal } from '@angular/core';
import { DttDataRow, DttDataset, LayoutProps } from '../models/dtt.model';

export interface DttDataPacket {
  dataset: DttDataset;
  rows: DttDataRow[];
}

export interface DttTransformContext {
  widgetId?: string;
  metric?: string;
  layoutProps?: LayoutProps;
}

export interface DttRowTransformer {
  readonly order: number;
  transform(packet: DttDataPacket, ctx: DttTransformContext): DttDataPacket;
}

export const DTT_ROW_TRANSFORMER = new InjectionToken<DttRowTransformer[]>('DTT_ROW_TRANSFORMER');

export interface DttWorkspacePlugin {
  readonly key: string;
  exportState(): unknown;
  hydrateState(data: unknown): void;
  resetState(): void;
}

export const DTT_WORKSPACE_PLUGIN = new InjectionToken<DttWorkspacePlugin[]>('DTT_WORKSPACE_PLUGIN');

export const DTT_VIRTUAL_SQL_EXECUTOR = new InjectionToken<(sql: string) => DttDataRow[] | null>(
  'DTT_VIRTUAL_SQL_EXECUTOR'
);

export interface DttFeatureFlags {
  filters: boolean;
  sqlLab: boolean;
  chartsExplore: boolean;
  versions: boolean;
  exports: boolean;
  fullscreen: boolean;
}

export const DTT_FEATURES = new InjectionToken<DttFeatureFlags>('DTT_FEATURES', {
  factory: () => ({
    filters: true,
    sqlLab: true,
    chartsExplore: true,
    versions: true,
    exports: true,
    fullscreen: true,
  }),
});

@Injectable({ providedIn: 'root' })
export class DttDataPipelineService {
  private readonly transformers = inject(DTT_ROW_TRANSFORMER, { optional: true }) ?? [];

  readonly emptyRows = signal<DttDataRow[]>([]).asReadonly();

  run(basePacket: DttDataPacket, ctx: DttTransformContext): DttDataPacket {
    if (!this.transformers.length) return basePacket;
    const ordered = [...this.transformers].sort((a, b) => a.order - b.order);
    return ordered.reduce((acc, tr) => tr.transform(acc, ctx), basePacket);
  }
}
