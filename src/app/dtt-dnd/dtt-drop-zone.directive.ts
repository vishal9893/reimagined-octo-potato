import { Directive, HostBinding, HostListener, inject, input, output, signal } from '@angular/core';
import { DttDndService } from './dtt-dnd.service';

@Directive({
  selector: '[dttDropZone]',
  standalone: true,
})
export class DttDropZoneDirective<T = unknown> {
  private readonly dnd = inject(DttDndService<T>);

  readonly dttDropAccept = input<(payload: T) => boolean>(() => true);
  readonly dttDropDisabled = input<boolean>(false);

  readonly dttDropped = output<T>();
  readonly dttHoverChange = output<boolean>();

  private readonly isOver = signal(false);

  @HostBinding('class.dtt-drop-over')
  get hoverClass(): boolean {
    return this.isOver();
  }

  @HostListener('dragenter', ['$event'])
  onDragEnter(event: DragEvent) {
    if (this.dttDropDisabled()) return;
    const payload = this.dnd.draggingPayload();
    if (payload === null || !this.dttDropAccept()(payload)) return;
    event.preventDefault();
    event.stopPropagation();
  }

  @HostListener('dragover', ['$event'])
  onDragOver(event: DragEvent) {
    if (this.dttDropDisabled()) return;
    const payload = this.dnd.draggingPayload();
    if (payload === null || !this.dttDropAccept()(payload)) return;

    event.preventDefault();
    event.stopPropagation();
    if (!this.isOver()) {
      this.isOver.set(true);
      this.dttHoverChange.emit(true);
    }
  }

  @HostListener('dragleave', ['$event'])
  onDragLeave(event: DragEvent) {
    event.stopPropagation();
    if (this.isOver()) {
      this.isOver.set(false);
      this.dttHoverChange.emit(false);
    }
  }

  @HostListener('drop', ['$event'])
  onDrop(event: DragEvent) {
    if (this.dttDropDisabled()) return;
    const payload = this.dnd.draggingPayload();
    this.isOver.set(false);
    this.dttHoverChange.emit(false);

    if (payload === null || !this.dttDropAccept()(payload)) return;

    event.preventDefault();
    event.stopPropagation();
    this.dnd.endDrag();
    this.dttDropped.emit(payload);
  }
}
