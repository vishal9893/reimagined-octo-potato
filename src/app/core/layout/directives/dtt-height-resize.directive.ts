import { Directive, HostListener, input, output } from '@angular/core';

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
