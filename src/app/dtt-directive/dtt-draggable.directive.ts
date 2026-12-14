import { DragRef, DropListRef, createDragRef, createDropListRef } from '@angular/cdk/drag-drop';
import {
  AfterViewInit,
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  effect,
  inject,
  input,
} from '@angular/core';
import { DttDndService } from './dtt-dnd.service';

const INTERACTIVE_SELECTOR = 'input, select, textarea, button, a, [data-no-drag]';

@Directive({
  selector: '[dttDraggable]',
  standalone: true,
})
export class DttDraggableDirective<T = unknown> implements AfterViewInit {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dnd = inject(DttDndService<T>);
  private readonly parentDraggable = inject(DttDraggableDirective, {
    optional: true,
    skipSelf: true,
  });

  readonly dttDraggable = input.required<T>();
  readonly dttDragDisabled = input<boolean>(false);
  readonly dttDragHandleSelector = input<string | null>(null);

  readonly dragRef: DragRef<T>;
  private readonly dropListRef: DropListRef<DttDraggableDirective<T>>;
  private handleObserver: MutationObserver | null = null;
  private isTempDisabledForControl = false;

  constructor() {
    this.el.nativeElement.setAttribute('data-dtt-draggable', '');
    this.dragRef = createDragRef<T>(this.injector, this.el, {
      dragStartThreshold: 3,
      pointerDirectionChangeThreshold: 5,
      zIndex: 10000,
      parentDragRef: this.parentDraggable?.dragRef,
    });

    this.dropListRef = createDropListRef<DttDraggableDirective<T>>(this.injector, this.el);
    this.dropListRef.sortingDisabled = true;
    this.dropListRef.withItems([this.dragRef]);

    const onEscapeCancel = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !this.dragRef.isDragging()) return;
      event.preventDefault();
      event.stopPropagation();
      this.dnd.endDrag();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
        window.dispatchEvent(new Event('touchend', { bubbles: true }));
      }
    };

    const startedSub = this.dragRef.started.subscribe(() => {
      this.dnd.startDrag(this.dttDraggable(), this.el.nativeElement);
      if (typeof window !== 'undefined') {
        window.addEventListener('keydown', onEscapeCancel, { capture: true });
      }
    });

    const beforeStartedSub = this.dragRef.beforeStarted.subscribe(() => {
      this.syncHandles();
    });

    const movedSub = this.dragRef.moved.subscribe((evt) => {
      this.dnd.updateDragPosition(evt.pointerPosition.x, evt.pointerPosition.y);
    });

    const endedSub = this.dragRef.ended.subscribe((evt) => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', onEscapeCancel, { capture: true });
      }
      this.dnd.completeDrop(evt.dropPoint.x, evt.dropPoint.y);
      this.dragRef.reset();
    });

    const host = this.el.nativeElement;
    const onPointerPress = (event: Event) => {
      if (this.dttDragHandleSelector()) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest(INTERACTIVE_SELECTOR)) {
        this.isTempDisabledForControl = true;
        this.dragRef.disabled = true;
        const restore = () => {
          this.isTempDisabledForControl = false;
          this.dragRef.disabled = this.dttDragDisabled();
        };
        if (typeof window !== 'undefined') {
          window.addEventListener('mouseup', restore, { once: true, capture: true });
          window.addEventListener('touchend', restore, { once: true, capture: true });
          window.addEventListener('touchcancel', restore, { once: true, capture: true });
        }
      }
    };

    host.addEventListener('mousedown', onPointerPress, { capture: true });
    host.addEventListener('touchstart', onPointerPress, { capture: true, passive: true });

    effect(() => {
      this.dragRef.data = this.dttDraggable();
    });

    effect(() => {
      const disabled = this.dttDragDisabled();
      if (!this.isTempDisabledForControl) {
        this.dragRef.disabled = disabled;
      }
      queueMicrotask(() => this.syncHandles());
    });

    effect(() => {
      this.dttDragHandleSelector();
      queueMicrotask(() => {
        this.syncHandles();
        this.setupHandleObserver();
      });
    });

    this.destroyRef.onDestroy(() => {
      if (this.dragRef.isDragging()) {
        this.dnd.endDrag();
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', onEscapeCancel, { capture: true });
      }
      beforeStartedSub.unsubscribe();
      startedSub.unsubscribe();
      movedSub.unsubscribe();
      endedSub.unsubscribe();
      host.removeEventListener('mousedown', onPointerPress, { capture: true });
      host.removeEventListener('touchstart', onPointerPress, { capture: true });
      this.handleObserver?.disconnect();
      this.handleObserver = null;
      this.dragRef.dispose();
      this.dropListRef.dispose();
    });
  }

  ngAfterViewInit(): void {
    this.syncHandles();
    this.setupHandleObserver();
  }

  private syncHandles(): void {
    if (this.isTempDisabledForControl) return;
    const selector = this.dttDragHandleSelector();
    if (!selector) {
      this.dragRef.withHandles([]);
      this.dragRef.disabled = this.dttDragDisabled();
      return;
    }
    const handles = Array.from(
      this.el.nativeElement.querySelectorAll<HTMLElement>(selector)
    ).filter((h) => h.closest('[data-dtt-draggable]') === this.el.nativeElement);
    this.dragRef.withHandles(handles);
    this.dragRef.disabled = this.dttDragDisabled() || handles.length === 0;
  }

  private setupHandleObserver(): void {
    this.handleObserver?.disconnect();
    this.handleObserver = null;
    const selector = this.dttDragHandleSelector();
    if (!selector || typeof MutationObserver === 'undefined') return;

    this.handleObserver = new MutationObserver(() => this.syncHandles());
    this.handleObserver.observe(this.el.nativeElement, { childList: true, subtree: true });
  }
}
