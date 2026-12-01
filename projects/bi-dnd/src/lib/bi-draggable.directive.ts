import { Directive, HostBinding, HostListener, inject, input } from '@angular/core';
import { BiDndService } from './bi-dnd.service';

@Directive({
  selector: '[biDraggable]',
  standalone: true,
})
export class BiDraggableDirective<T = unknown> {
  private readonly dnd = inject(BiDndService<T>);

  readonly biDraggable = input.required<T>();
  readonly biDragDisabled = input<boolean>(false);
  readonly biDragHandleSelector = input<string | null>(null);

  private handlePressed = false;

  @HostBinding('attr.draggable')
  get isDraggable(): boolean {
    return !this.biDragDisabled();
  }

  @HostListener('pointerdown', ['$event'])
  onPointerDown(event: PointerEvent) {
    const selector = this.biDragHandleSelector();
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
    if (this.biDragDisabled()) {
      event.preventDefault();
      return;
    }
    if (this.biDragHandleSelector() && !this.handlePressed) {
      event.preventDefault();
      return;
    }
    event.stopPropagation();
    event.dataTransfer?.setData('text/plain', 'bi-dnd');
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'copyMove';
    }
    this.dnd.startDrag(this.biDraggable());
  }

  @HostListener('dragend')
  onDragEnd() {
    this.handlePressed = false;
    this.dnd.endDrag();
  }
}
