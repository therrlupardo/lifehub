import {
  Component,
  computed,
  inject,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { formatRoutineSummary, routineSummary } from '@lifehub/domain';
import { ButtonModule } from 'primeng/button';
import { Dialog } from 'primeng/dialog';
import { DoseLabelPipe } from '../../shared/dose-label/dose-label.pipe';
import { TRAINING_TYPE_LABEL } from '../routine-summary';
import { TrainingService } from '../training.service';

/**
 * A read-only look at one routine in a dialog: its name, the summary line
 * ("Rozciąganie, 6 ćwiczeń, 10 serii, ~10 minut") and the ordered exercises
 * with their sets. Nothing here starts, edits or changes anything — it lets a
 * flow such as Wieczorne planowanie show what an Odwołanie points at without
 * leaving it. The host passes the routine id and clears it on `closed`.
 */
@Component({
  selector: 'lh-routine-preview',
  imports: [ButtonModule, Dialog, DoseLabelPipe],
  templateUrl: './routine-preview.html',
  styleUrl: './routine-preview.scss',
  encapsulation: ViewEncapsulation.None,
})
export class RoutinePreview {
  private readonly training = inject(TrainingService);

  /** The routine to show; `null` keeps the dialog closed. */
  readonly routineId = input<string | null>(null);
  /** Shown as the header while the routine loads (e.g. the Odwołanie's title). */
  readonly fallbackTitle = input('');

  readonly closed = output<void>();

  protected readonly visible = computed(() => this.routineId() !== null);

  protected readonly routine = rxResource({
    params: () => this.routineId() ?? undefined,
    stream: ({ params: id }) => this.training.getRoutine(id),
  });

  protected readonly header = computed(() =>
    this.routine.hasValue() ? this.routine.value().name : this.fallbackTitle(),
  );

  /** "Rozciąganie, 6 ćwiczeń, 10 serii, ~10 minut". */
  protected readonly summary = computed(() => {
    if (!this.routine.hasValue()) return null;
    const routine = this.routine.value();
    const summary = formatRoutineSummary(routineSummary(routine.items));
    return `${TRAINING_TYPE_LABEL[routine.type]}, ${summary}`;
  });

  protected onVisibleChange(visible: boolean): void {
    if (!visible) this.closed.emit();
  }
}
