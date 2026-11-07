import { DecimalPipe } from '@angular/common';
import {
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import type { ManualEntryView } from '@lifehub/domain';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmPopup } from 'primeng/confirmpopup';
import { Dialog } from 'primeng/dialog';
import { GoalsService } from '../goals.service';
import { apiErrorMessage } from '../../shared/api-error/api-error-message';
import { Icon } from '../../shared/icon/icon';
import { polishShortDayLabel } from './goal-dates';
import { ManualEntryForm } from './manual-entry-form';

/** Which entry the dialog is open for: a new one, an existing one, or closed. */
type EntryDialog =
  | { mode: 'closed' }
  | { mode: 'add' }
  | { mode: 'edit'; entry: ManualEntryView };

/**
 * "Wpisy ręczne" of a manual-source goal (#48): the entry list, newest first,
 * with add / edit in a dialog and delete behind a confirmation popup. Mutations
 * are offered only while `editable` (goal `OPEN` or `GRACE`); after each one
 * the list reloads and `changed` tells the host to refresh the goal state.
 */
@Component({
  selector: 'lh-manual-entries',
  imports: [
    DecimalPipe,
    ButtonModule,
    ConfirmPopup,
    Dialog,
    Icon,
    ManualEntryForm,
  ],
  providers: [ConfirmationService],
  templateUrl: './manual-entries.html',
  styleUrl: './manual-entries.scss',
  encapsulation: ViewEncapsulation.None,
})
export class ManualEntries {
  private readonly goals = inject(GoalsService);
  private readonly confirmation = inject(ConfirmationService);

  readonly goalId = input.required<string>();
  readonly year = input.required<number>();
  /** Whether entries may still be added, changed and removed. */
  readonly editable = input.required<boolean>();

  readonly changed = output<void>();

  // region state
  protected readonly entriesResource = rxResource({
    params: () => this.goalId(),
    stream: ({ params }) => this.goals.entries(params),
  });

  /** Entries newest first, each with its Polish day label. */
  protected readonly rows = computed(() =>
    [...(this.entriesResource.hasValue() ? this.entriesResource.value() : [])]
      .sort(
        (left, right) =>
          new Date(right.eventDate).getTime() -
          new Date(left.eventDate).getTime(),
      )
      .map((entry) => ({ entry, day: polishShortDayLabel(entry.eventDate) })),
  );

  protected readonly dialog = signal<EntryDialog>({ mode: 'closed' });
  protected readonly dialogOpen = computed(
    () => this.dialog().mode !== 'closed',
  );
  protected readonly editedEntry = computed(() => {
    const dialog = this.dialog();
    return dialog.mode === 'edit' ? dialog.entry : null;
  });

  /** Inline message of a failed delete. */
  protected readonly deleteError = signal<string | null>(null);
  // endregion

  // region actions
  protected openAdd(): void {
    this.deleteError.set(null);
    this.dialog.set({ mode: 'add' });
  }

  protected openEdit(entry: ManualEntryView): void {
    this.deleteError.set(null);
    this.dialog.set({ mode: 'edit', entry });
  }

  protected closeDialog(): void {
    this.dialog.set({ mode: 'closed' });
  }

  protected onSaved(): void {
    this.closeDialog();
    this.afterChange();
  }

  protected confirmDelete(event: Event, entry: ManualEntryView): void {
    this.confirmation.confirm({
      target: event.currentTarget as EventTarget,
      message: 'Usunąć ten wpis?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Usuń',
      rejectLabel: 'Anuluj',
      acceptButtonProps: { severity: 'danger' },
      rejectButtonProps: { severity: 'secondary', text: true },
      accept: () => this.delete(entry),
    });
  }

  protected retry(): void {
    this.entriesResource.reload();
  }
  // endregion

  // region helpers
  private delete(entry: ManualEntryView): void {
    this.deleteError.set(null);
    this.goals.removeEntry(this.goalId(), entry.id).subscribe({
      next: () => this.afterChange(),
      error: (error: unknown) => {
        console.warn('[goal-details] deleting the manual entry failed', error);
        this.deleteError.set(
          apiErrorMessage(
            error,
            'Nie udało się usunąć wpisu. Spróbuj ponownie.',
          ),
        );
      },
    });
  }

  private afterChange(): void {
    this.entriesResource.reload();
    this.changed.emit();
  }
  // endregion
}
