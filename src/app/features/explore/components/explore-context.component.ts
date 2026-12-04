import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-explore-context',
  imports: [RouterLink],
  template: `
    <section
      class="rounded-lg bg-nbs-surface px-4 py-3"
      aria-label="Statistical context"
    >
      <dl class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt class="text-xs font-medium text-nbs-muted">Indicator</dt>
          <dd class="mt-0.5 text-sm font-medium text-nbs-ink">
            {{ indicator() }}
          </dd>
        </div>
        @if (unit()) {
          <div>
            <dt class="text-xs font-medium text-nbs-muted">Unit</dt>
            <dd class="mt-0.5 text-sm font-medium text-nbs-ink">
              {{ unit() }}
            </dd>
          </div>
        }
        @if (period()) {
          <div>
            <dt class="text-xs font-medium text-nbs-muted">Period</dt>
            <dd class="mt-0.5 text-sm font-medium text-nbs-ink">
              {{ period() }}
            </dd>
          </div>
        }
        @if (place()) {
          <div>
            <dt class="text-xs font-medium text-nbs-muted">Place</dt>
            <dd class="mt-0.5 text-sm font-medium text-nbs-ink">
              {{ place() }}
            </dd>
          </div>
        }
        @if (revision()) {
          <div>
            <dt class="text-xs font-medium text-nbs-muted">Revision</dt>
            <dd class="mt-0.5 text-sm font-medium text-nbs-ink">
              {{ revision() }}
            </dd>
          </div>
        }
      </dl>
      @if (sourceUrl()) {
        <a
          class="mt-3 inline-flex text-sm font-medium text-nbs-primary underline decoration-nbs-primary/30 underline-offset-2 hover:decoration-nbs-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nbs-primary/40"
          [routerLink]="sourceUrl()"
        >
          Source record
        </a>
      }
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExploreContextComponent {
  readonly indicator = input.required<string>();
  readonly unit = input('');
  readonly period = input('');
  readonly place = input('');
  readonly revision = input('');
  readonly sourceUrl = input('');
}
