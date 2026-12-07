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

@Directive({
  selector: '[dttHeightResize]',
  standalone: true,
})
export class DttHeightResizeDirective {
  readonly dttHeightResize = input<number>(0);
  readonly dttHeightStep = input<number>(1);
  readonly dttHeightMin = input<number>(100);
  readonly dttHeightMax = input<number>(640);
  readonly dttHeightTargetSelector = input<string>('.node-chart, .node-grid');
  readonly dttHeightRowSelector = input<string>('.row-grid-12');

  readonly dttHeightPreview = output<{ active: boolean; heightPx: number }>();
  readonly dttHeightCommit = output<number>();

  @HostListener('pointerdown', ['$event'])
  onPointerDown(event: PointerEvent) {
    event.preventDefault();
    event.stopPropagation();

    const targetEl = (event.target as HTMLElement).closest(
      this.dttHeightTargetSelector()
    ) as HTMLElement | null;
    if (!targetEl) return;

    // Collect sibling widget heights in the same row so dragging snaps cleanly to match them
    const rowEl = targetEl.closest(this.dttHeightRowSelector());
    const siblingHeights = rowEl
      ? Array.from(rowEl.querySelectorAll(this.dttHeightTargetSelector()))
          .filter((el) => el !== targetEl)
          .map((el) => Math.round(el.getBoundingClientRect().height))
      : [];

    const savedHeight = Number(this.dttHeightResize() ?? 0);
    const startHeight = savedHeight || Math.round(targetEl.getBoundingClientRect().height);
    const startY = event.clientY;
    const step = this.dttHeightStep();
    let currentHeight = startHeight;

    this.dttHeightPreview.emit({ active: true, heightPx: currentHeight });

    const onMove = (moveEvent: PointerEvent) => {
      const raw = Math.round(startHeight + (moveEvent.clientY - startY));
      const clamped = Math.min(this.dttHeightMax(), Math.max(this.dttHeightMin(), raw));
      const matchedSibling = siblingHeights.find((h) => Math.abs(h - clamped) <= 8);
      currentHeight =
        matchedSibling !== undefined
          ? matchedSibling
          : Math.round(clamped / step) * step;
      this.dttHeightPreview.emit({ active: true, heightPx: currentHeight });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      this.dttHeightPreview.emit({ active: false, heightPx: currentHeight });
      if (currentHeight !== savedHeight) {
        this.dttHeightCommit.emit(currentHeight);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }
}
