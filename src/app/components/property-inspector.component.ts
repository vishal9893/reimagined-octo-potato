import { Component, computed, inject, signal } from '@angular/core';
import { BiDashboardStore } from '../store/bi-dashboard.store';

@Component({
  selector: 'app-property-inspector',
  standalone: true,
  template: `
    @if (store.selectedNode(); as node) {
      <section class="inspector">
        <div class="insp-head">
          <h4>Properties: {{ node.type }}</h4>
          <button class="close-btn" (click)="store.selectNodeForEdit(null)">&times;</button>
        </div>

        <div class="field">
          <label>Node Name (node.name)</label>
          <input
            type="text"
            [value]="node.name"
            (change)="onNameChange(node.id, $event)"
          />
        </div>

        <div class="subhead">layoutProps (Add / Update / Delete)</div>

        @for (entry of propEntries(); track entry.key) {
          <div class="prop-row">
            <span class="prop-key">{{ entry.key }}</span>
            <input
              type="text"
              class="prop-val"
              [value]="entry.value"
              (change)="onPropChange(node.id, entry.key, $event)"
            />
            <button
              class="del-btn"
              title="Delete property"
              (click)="store.deleteLayoutProp(node.id, entry.key)"
            >
              &times;
            </button>
          </div>
        } @empty {
          <div class="empty">No layoutProps yet. Add one below.</div>
        }

        <div class="add-prop">
          <input
            type="text"
            placeholder="New key (e.g. color)"
            [value]="newKey()"
            (input)="newKey.set($any($event.target).value)"
          />
          <input
            type="text"
            placeholder="Value"
            [value]="newVal()"
            (input)="newVal.set($any($event.target).value)"
            (keydown.enter)="addProp(node.id)"
          />
          <button class="add-btn" (click)="addProp(node.id)">+ Add</button>
        </div>
      </section>
    }
  `,
  styles: `
    .inspector {
      margin-top: 10px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-top: 3px solid #20a7c9;
      border-radius: 8px;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .insp-head { display: flex; justify-content: space-between; align-items: center; }
    h4 { margin: 0; font-size: 0.88rem; text-transform: capitalize; color: #0f172a; }
    .close-btn { border: none; background: transparent; font-size: 1.1rem; cursor: pointer; color: #64748b; }
    .field { display: flex; flex-direction: column; gap: 3px; }
    label, .subhead { font-size: 0.72rem; font-weight: 700; color: #475569; text-transform: uppercase; }
    input { padding: 5px 7px; border: 1px solid #cbd5e1; border-radius: 4px; font-size: 0.8rem; }
    .prop-row { display: grid; grid-template-columns: 88px 1fr 24px; gap: 4px; align-items: center; }
    .prop-key { font-size: 0.75rem; font-weight: 600; color: #334155; overflow: hidden; text-overflow: ellipsis; }
    .prop-val { min-width: 0; }
    .del-btn { border: 1px solid #fecaca; background: #fff; color: #b91c1c; border-radius: 4px; cursor: pointer; font-weight: 700; }
    .add-prop { display: grid; grid-template-columns: 1fr 1fr auto; gap: 4px; padding-top: 6px; border-top: 1px dashed #cbd5e1; }
    .add-prop input { min-width: 0; }
    .add-btn { padding: 5px 8px; border: none; border-radius: 4px; background: #20a7c9; color: #fff; font-weight: 600; font-size: 0.76rem; cursor: pointer; }
    .empty { font-size: 0.75rem; color: #94a3b8; }
  `,
})
export class PropertyInspectorComponent {
  readonly store = inject(BiDashboardStore);

  readonly newKey = signal('');
  readonly newVal = signal('');

  readonly propEntries = computed(() => {
    const node = this.store.selectedNode();
    if (!node) return [];
    return Object.entries(node.layoutProps).map(([key, value]) => ({
      key,
      value: String(value ?? ''),
    }));
  });

  onNameChange(id: string, event: Event) {
    this.store.setNodeName(id, (event.target as HTMLInputElement).value);
  }

  onPropChange(id: string, key: string, event: Event) {
    const raw = (event.target as HTMLInputElement).value;
    const parsed = raw !== '' && !Number.isNaN(Number(raw)) ? Number(raw) : raw;
    this.store.updateLayoutProp(id, key, parsed);
  }

  addProp(id: string) {
    const k = this.newKey().trim();
    if (!k) return;
    const raw = this.newVal().trim();
    const parsed = raw !== '' && !Number.isNaN(Number(raw)) ? Number(raw) : raw;
    this.store.updateLayoutProp(id, k, parsed);
    this.newKey.set('');
    this.newVal.set('');
  }
}
