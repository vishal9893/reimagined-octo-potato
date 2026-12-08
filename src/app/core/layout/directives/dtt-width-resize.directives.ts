import { Directive, HostListener, input, output } from '@angular/core';

@Directive({
  selector: '[dttWidthResize]',
  standalone: true,
})
export class DttWidthResizeDirective {
  readonly dttWidthResize = input<number>(6);
  readonly dttWidthCols = input<number>(12);
  readonly dttWidthContainerSelector = input<string>('.row-grid-12');

  readonly dttWidthPreview = output<{ active: boolean; span: number }>();
  readonly dttWidthCommit = output<number>();

  @HostListener('pointerdown', ['$event'])
  onPointerDown(event: PointerEvent) {
    event.preventDefault();
    event.stopPropagation();

    const container = (event.target as HTMLElement).closest(
      this.dttWidthContainerSelector()
    ) as HTMLElement | null;
    if (!container) return;

    const totalCols = this.dttWidthCols();
    const colUnitWidth = container.getBoundingClientRect().width / totalCols;
    const startX = event.clientX;
    const initialSpan = Number(this.dttWidthResize() ?? 6);
    let currentSpan = initialSpan;

    this.dttWidthPreview.emit({ active: true, span: currentSpan });

    const onMove = (moveEvent: PointerEvent) => {
      const deltaCols = Math.round((moveEvent.clientX - startX) / colUnitWidth);
      currentSpan = Math.min(totalCols, Math.max(1, initialSpan + deltaCols));
      this.dttWidthPreview.emit({ active: true, span: currentSpan });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      this.dttWidthPreview.emit({ active: false, span: currentSpan });
      if (currentSpan !== initialSpan) {
        this.dttWidthCommit.emit(currentSpan);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }
}
