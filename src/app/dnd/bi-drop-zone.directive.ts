import { Directive, HostBinding, HostListener, inject, input, output, signal } from '@angular/core';
import { BiDndService } from './bi-dnd.service';

@Directive({
  selector: '[biDropZone]',
  standalone: true,
})
export class BiDropZoneDirective<T = unknown> {
  private readonly dnd = inject(BiDndService<T>);

  readonly biDropAccept = input<(payload: T) => boolean>(() => true);
  readonly biDropDisabled = input<boolean>(false);

  readonly biDropped = output<T>();
  readonly biHoverChange = output<boolean>();

  private readonly isOver = signal(false);

  @HostBinding('class.bi-drop-over')
  get hoverClass(): boolean {
    return this.isOver();
  }

  @HostListener('dragenter', ['$event'])
  onDragEnter(event: DragEvent) {
    if (this.biDropDisabled()) return;
    const payload = this.dnd.draggingPayload();
    if (payload === null || !this.biDropAccept()(payload)) return;
    event.preventDefault();
    event.stopPropagation();
  }

  @HostListener('dragover', ['$event'])
  onDragOver(event: DragEvent) {
    if (this.biDropDisabled()) return;
    const payload = this.dnd.draggingPayload();
    if (payload === null || !this.biDropAccept()(payload)) return;

    event.preventDefault();
    event.stopPropagation();
    if (!this.isOver()) {
      this.isOver.set(true);
      this.biHoverChange.emit(true);
    }
  }

  @HostListener('dragleave', ['$event'])
  onDragLeave(event: DragEvent) {
    event.stopPropagation();
    if (this.isOver()) {
      this.isOver.set(false);
      this.biHoverChange.emit(false);
    }
  }

  @HostListener('drop', ['$event'])
  onDrop(event: DragEvent) {
    if (this.biDropDisabled()) return;
    const payload = this.dnd.draggingPayload();
    this.isOver.set(false);
    this.biHoverChange.emit(false);

    if (payload === null || !this.biDropAccept()(payload)) return;

    event.preventDefault();
    event.stopPropagation();
    this.dnd.endDrag();
    this.biDropped.emit(payload);
  }
}
