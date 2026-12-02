import {
  DestroyRef,
  Directive,
  ElementRef,
  effect,
  inject,
  input,
} from '@angular/core';

export type NbsSwapEnterMode = 'enter' | 'fade';

const ANIMATION_CLASSES = ['nbs-enter', 'nbs-fade'] as const;
const TOKEN = 'nbsSwapToken';

/**
 * Re-runs an entrance animation whenever `swapKey` changes. The animation class
 * is removed once it finishes so the host never retains a lingering transform,
 * which would otherwise become a containing block and trap `position: fixed`
 * descendants (e.g. modal overlays) inside the host instead of the viewport.
 */
@Directive({
  selector: '[appNbsSwapEnter]',
  standalone: true,
})
export class NbsSwapEnterDirective {
  readonly swapKey = input<string | number | boolean | null | undefined>(
    undefined,
    { alias: 'appNbsSwapEnter' },
  );
  readonly mode = input<NbsSwapEnterMode>('enter', {
    alias: 'appNbsSwapEnterMode',
  });

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private token = 0;
  private startedAt = 0;

  constructor() {
    const el = this.host.nativeElement;
    el.addEventListener('animationend', this.onAnimationEnd);
    this.destroyRef.onDestroy(() =>
      el.removeEventListener('animationend', this.onAnimationEnd),
    );

    effect(() => {
      this.swapKey();
      this.play(this.mode() === 'fade' ? 'nbs-fade' : 'nbs-enter');
    });
  }

  private play(next: (typeof ANIMATION_CLASSES)[number]): void {
    const el = this.host.nativeElement;
    this.token += 1;
    el.dataset[TOKEN] = String(this.token);
    el.classList.remove(...ANIMATION_CLASSES);
    el.getBoundingClientRect();
    el.classList.add(next);
    this.startedAt = performance.now();
  }

  private readonly onAnimationEnd = (event: AnimationEvent): void => {
    const el = this.host.nativeElement;
    if (
      event.target !== el ||
      event.timeStamp <= this.startedAt ||
      el.dataset[TOKEN] !== String(this.token)
    ) {
      return;
    }
    el.classList.remove(...ANIMATION_CLASSES);
  };
}
