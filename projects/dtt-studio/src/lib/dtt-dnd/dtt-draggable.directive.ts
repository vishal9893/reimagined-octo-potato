import { Directive, HostBinding, HostListener, inject, input } from '@angular/core';
import { DttDndService } from './dtt-dnd.service';

@Directive({
  selector: '[dttDraggable]',
  standalone: true,
})
export class DttDraggableDirective<T = unknown> {
  private readonly dnd = inject(DttDndService<T>);

  readonly dttDraggable = input.required<T>();
  readonly dttDragDisabled = input<boolean>(false);
  readonly dttDragHandleSelector = input<string | null>(null);

  private handlePressed = false;

  @HostBinding('attr.draggable')
  get isDraggable(): boolean {
    return !this.dttDragDisabled();
  }

  @HostListener('pointerdown', ['$event'])
  onPointerDown(event: PointerEvent) {
    const selector = this.dttDragHandleSelector();
    if (!selector) {
      this.handlePressed = true;
      return;
    }
    this.handlePressed = !!(event.target as HTMLElement | null)?.closest(selector);
  }

  @HostListener('pointerup')
  onPointerUp() {
    this.handlePressed = false;
  }

  @HostListener('dragstart', ['$event'])
  onDragStart(event: DragEvent) {
    if (this.dttDragDisabled()) {
      event.preventDefault();
      return;
    }
    if (this.dttDragHandleSelector() && !this.handlePressed) {
      event.preventDefault();
      return;
    }
    event.stopPropagation();
    event.dataTransfer?.setData('text/plain', 'dtt-dnd');
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'copyMove';
    }
    this.dnd.startDrag(this.dttDraggable());
  }

  @HostListener('dragend')
  onDragEnd() {
    this.handlePressed = false;
    this.dnd.endDrag();
  }
}
