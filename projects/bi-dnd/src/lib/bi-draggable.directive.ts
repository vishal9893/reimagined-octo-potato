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

  @HostBinding('attr.draggable')
  get isDraggable(): boolean {
    return !this.biDragDisabled();
  }

  @HostListener('dragstart', ['$event'])
  onDragStart(event: DragEvent) {
    if (this.biDragDisabled()) return;
    event.stopPropagation();
    event.dataTransfer?.setData('text/plain', 'bi-dnd');
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'copyMove';
    }
    this.dnd.startDrag(this.biDraggable());
  }

  @HostListener('dragend')
  onDragEnd() {
    this.dnd.endDrag();
  }
}
