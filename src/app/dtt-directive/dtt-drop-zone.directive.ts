import {
  Directive,
  ElementRef,
  HostBinding,
  OnDestroy,
  OnInit,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { DttDndService, DttDropZoneHandle } from './dtt-dnd.service';

@Directive({
  selector: '[dttDropZone]',
  standalone: true,
})
export class DttDropZoneDirective<T = unknown> implements OnInit, OnDestroy {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly dnd = inject(DttDndService<T>);

  readonly dttDropAccept = input<(payload: T) => boolean>(() => true);
  readonly dttDropDisabled = input<boolean>(false);
  readonly dttDropLabel = input<string>('');
  readonly dttDropKey = input<string>('');
  readonly dttDropInvalid = input<boolean>(false);

  readonly dttDropped = output<T>();
  readonly dttHoverChange = output<boolean>();

  private readonly isOver = signal(false);

  @HostBinding('class.dtt-drop-over')
  get hoverClass(): boolean {
    return this.isOver();
  }

  private readonly handle: DttDropZoneHandle<T> = {
    element: this.el.nativeElement,
    canAccept: (payload: T) => !this.dttDropDisabled() && this.dttDropAccept()(payload),
    setHovered: (over: boolean) => {
      if (this.isOver() !== over) {
        this.isOver.set(over);
        this.dttHoverChange.emit(over);
      }
    },
    emitDrop: (payload: T) => {
      this.dttDropped.emit(payload);
    },
    getLabel: () => this.dttDropLabel(),
    getKey: () => this.dttDropKey(),
    isInvalid: () => this.dttDropInvalid(),
  };

  ngOnInit(): void {
    this.dnd.registerDropZone(this.handle);
  }

  ngOnDestroy(): void {
    this.dnd.unregisterDropZone(this.el.nativeElement);
  }
}
