import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  computed,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { map } from 'rxjs';
import { GoalSourceLabelPipe } from '../goal-source-label.pipe';
import { GoalTile } from '../goal-tile/goal-tile';
import { GoalsService } from '../goals.service';
import { apiErrorMessage } from './api-error-message';
import { GoalContributions } from './goal-contributions';
import { ManualEntries } from './manual-entries';
import { BackLink } from '../../shared/back-link/back-link';

/**
 * Szczegóły celu (#48): header with source and year, the progress tile, an
 * editability banner (grace window / frozen), edit & delete actions, the
 * contribution history grouped by day and — for a manual-source goal — its
 * manual entries. The goal id comes from the `goals/:id` route.
 */
@Component({
  selector: 'lh-goal-details',
  imports: [
    RouterLink,
    ButtonModule,
    ConfirmDialog,
    GoalSourceLabelPipe,
    BackLink,
    GoalTile,
    GoalContributions,
    ManualEntries,
  ],
  providers: [ConfirmationService],
  templateUrl: './goal-details.html',
  styleUrl: './goal-details.scss',
  encapsulation: ViewEncapsulation.None,
})
export class GoalDetails {
  private readonly goals = inject(GoalsService);
  private readonly router = inject(Router);
  private readonly confirmation = inject(ConfirmationService);

  // region data
  private readonly goalId = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((params) => params.get('id'))),
    { initialValue: null },
  );

  protected readonly goalResource = rxResource({
    params: () => this.goalId() ?? undefined,
    stream: ({ params }) => this.goals.get(params),
  });

  protected readonly contributionsResource = rxResource({
    params: () => this.goalId() ?? undefined,
    stream: ({ params }) => this.goals.contributions(params),
  });
  // endregion

  // region state
  protected readonly goal = computed(() =>
    this.goalResource.hasValue() ? this.goalResource.value() : null,
  );

  protected readonly notFound = computed(() => {
    const error = this.goalResource.error();
    return error instanceof HttpErrorResponse && error.status === 404;
  });

  protected readonly contributions = computed(() =>
    this.contributionsResource.hasValue()
      ? this.contributionsResource.value()
      : [],
  );

  protected readonly canEdit = computed(
    () => this.goal()?.editability === 'OPEN',
  );
  protected readonly canDelete = computed(() => {
    const editability = this.goal()?.editability;
    return editability === 'OPEN' || editability === 'GRACE';
  });
  /** Manual entries may change while the goal is open or in its grace window. */
  protected readonly entriesEditable = this.canDelete;

  protected readonly deleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);
  // endregion

  // region actions
  protected confirmDelete(): void {
    const goal = this.goal();
    if (!goal) return;
    this.confirmation.confirm({
      header: 'Usunąć cel?',
      message: `Cel „${goal.name}” zniknie razem z historią wkładów. Tej operacji nie można cofnąć.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Usuń',
      rejectLabel: 'Anuluj',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', text: true },
      accept: () => this.delete(goal.id),
    });
  }

  /** Manual entries changed → goal state and history changed too. */
  protected refresh(): void {
    this.goalResource.reload();
    this.contributionsResource.reload();
  }

  // endregion

  // region helpers
  private delete(id: string): void {
    this.deleting.set(true);
    this.deleteError.set(null);
    this.goals.remove(id).subscribe({
      next: () => {
        this.deleting.set(false);
        void this.router.navigate(['/goals']);
      },
      error: (error: unknown) => {
        console.warn('[goal-details] deleting the goal failed', error);
        this.deleting.set(false);
        this.deleteError.set(
          apiErrorMessage(
            error,
            'Nie udało się usunąć celu. Spróbuj ponownie.',
          ),
        );
      },
    });
  }
  // endregion
}
