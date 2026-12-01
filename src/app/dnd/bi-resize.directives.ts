import { Directive, HostListener, input, output } from '@angular/core';

@Directive({
  selector: '[biWidthResize]',
  standalone: true,
})
export class BiWidthResizeDirective {
  readonly biWidthResize = input<number>(6);
  readonly biWidthCols = input<number>(12);
  readonly biWidthContainerSelector = input<string>('.row-grid-12');

  readonly biWidthPreview = output<{ active: boolean; span: number }>();
  readonly biWidthCommit = output<number>();

  @HostListener('pointerdown', ['$event'])
  onPointerDown(event: PointerEvent) {
    event.preventDefault();
    event.stopPropagation();

    const container = (event.target as HTMLElement).closest(
      this.biWidthContainerSelector()
    ) as HTMLElement | null;
    if (!container) return;

    const totalCols = this.biWidthCols();
    const colUnitWidth = container.getBoundingClientRect().width / totalCols;
    const startX = event.clientX;
    const initialSpan = Number(this.biWidthResize() ?? 6);
    let currentSpan = initialSpan;

    this.biWidthPreview.emit({ active: true, span: currentSpan });

    const onMove = (moveEvent: PointerEvent) => {
      const deltaCols = Math.round((moveEvent.clientX - startX) / colUnitWidth);
      currentSpan = Math.min(totalCols, Math.max(1, initialSpan + deltaCols));
      this.biWidthPreview.emit({ active: true, span: currentSpan });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      this.biWidthPreview.emit({ active: false, span: currentSpan });
      if (currentSpan !== initialSpan) {
        this.biWidthCommit.emit(currentSpan);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }
}

@Directive({
  selector: '[biHeightResize]',
  standalone: true,
})
export class BiHeightResizeDirective {
  readonly biHeightResize = input<number>(0);
  readonly biHeightStep = input<number>(1);
  readonly biHeightMin = input<number>(100);
  readonly biHeightMax = input<number>(640);
  readonly biHeightTargetSelector = input<string>('.node-chart, .node-grid');
  readonly biHeightRowSelector = input<string>('.row-grid-12');

  readonly biHeightPreview = output<{ active: boolean; heightPx: number }>();
  readonly biHeightCommit = output<number>();

  @HostListener('pointerdown', ['$event'])
  onPointerDown(event: PointerEvent) {
    event.preventDefault();
    event.stopPropagation();

    const targetEl = (event.target as HTMLElement).closest(
      this.biHeightTargetSelector()
    ) as HTMLElement | null;
    if (!targetEl) return;

    // Collect sibling widget heights in the same row so dragging snaps cleanly to match them
    const rowEl = targetEl.closest(this.biHeightRowSelector());
    const siblingHeights = rowEl
      ? Array.from(rowEl.querySelectorAll(this.biHeightTargetSelector()))
          .filter((el) => el !== targetEl)
          .map((el) => Math.round(el.getBoundingClientRect().height))
      : [];

    const savedHeight = Number(this.biHeightResize() ?? 0);
    const startHeight = savedHeight || Math.round(targetEl.getBoundingClientRect().height);
    const startY = event.clientY;
    const step = this.biHeightStep();
    let currentHeight = startHeight;

    this.biHeightPreview.emit({ active: true, heightPx: currentHeight });

    const onMove = (moveEvent: PointerEvent) => {
      const raw = Math.round(startHeight + (moveEvent.clientY - startY));
      const clamped = Math.min(this.biHeightMax(), Math.max(this.biHeightMin(), raw));
      const matchedSibling = siblingHeights.find((h) => Math.abs(h - clamped) <= 8);
      currentHeight =
        matchedSibling !== undefined
          ? matchedSibling
          : Math.round(clamped / step) * step;
      this.biHeightPreview.emit({ active: true, heightPx: currentHeight });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      this.biHeightPreview.emit({ active: false, heightPx: currentHeight });
      if (currentHeight !== savedHeight) {
        this.biHeightCommit.emit(currentHeight);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }
}
