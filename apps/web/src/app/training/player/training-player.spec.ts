import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { RoutineDto, TrainingSessionDto } from '../training.service';
import { TrainingPlayer } from './training-player';

// item1: 1 timed set (10s, no rest) -> item2: 1 rep-based set (no rest).
// buildSteps() -> [work(i1), rest(i1, 0s), work(i2, reps)] — the trailing
// rest after the very last set is dropped, but the rest between item1 and
// item2 is real (a 0s rest is still a step; it just never blocks the UI
// since we drive the clock only via explicit clicks in these tests, not a
// live rAF loop).
const ROUTINE: RoutineDto = {
  id: 'r1',
  name: 'Wieczorne rozciąganie',
  type: 'stretching',
  items: [
    {
      id: 'i1',
      order: 0,
      sets: 1,
      durationS: 10,
      reps: null,
      restS: 0,
      loadKg: null,
      exercise: {
        id: 'ex1',
        name: 'Deska',
        description: '',
        bodyParts: ['core'],
        trainingTypes: ['strength'],
        helpUrl: null,
      },
    },
    {
      id: 'i2',
      order: 1,
      sets: 1,
      durationS: null,
      reps: 8,
      restS: 0,
      loadKg: null,
      exercise: {
        id: 'ex2',
        name: 'Przysiad',
        description: '',
        bodyParts: [],
        trainingTypes: ['stretching'],
        helpUrl: null,
      },
    },
  ],
};

const SESSION: TrainingSessionDto = {
  id: 's1',
  routineId: 'r1',
  startedAt: new Date(),
  itemsDone: [],
  notes: null,
  complete: false,
};

/** Stand-in for the routine list the finished screen links back to. */
@Component({ template: '' })
class RoutineListStub {}

describe('TrainingPlayer', () => {
  let httpMock: HttpTestingController;
  let fixture: ComponentFixture<TrainingPlayer>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TrainingPlayer],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideRouter([
          { path: 'training/routines', component: RoutineListStub },
        ]),
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);

    fixture = TestBed.createComponent(TrainingPlayer);
    fixture.componentRef.setInput('routine', ROUTINE);
    fixture.componentRef.setInput('session', SESSION);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    httpMock.verify();
  });

  function el(testid: string) {
    return (fixture.nativeElement as HTMLElement).querySelector(
      `[data-testid="${testid}"]`,
    );
  }
  function byLabel(label: string) {
    return (fixture.nativeElement as HTMLElement).querySelector(
      `[aria-label="${label}"]`,
    ) as HTMLButtonElement;
  }
  /** Taps through the opening "Przygotuj się" countdown into set 1. */
  function startFirstSet() {
    (el('player-main') as HTMLElement).click();
    fixture.detectChanges();
  }
  /** Checks off i1 and the rep-based i2, landing on the finished screen. */
  function finishRoutine() {
    startFirstSet();
    byLabel('dalej').click(); // i1 done -> rest
    fixture.detectChanges();
    httpMock
      .expectOne('/api/training/sessions/s1')
      .flush({ ...SESSION, itemsDone: ['i1'] });
    byLabel('dalej').click(); // rest -> i2 (reps)
    fixture.detectChanges();
    (el('player-complete-set') as HTMLButtonElement).click();
    fixture.detectChanges();
    httpMock
      .expectOne('/api/training/sessions/s1')
      .flush({ ...SESSION, itemsDone: ['i1', 'i2'], complete: true });
    httpMock.expectOne('/api/training/streak').flush({
      type: null,
      current: 1,
      longest: 1,
      doneToday: true,
      lastQualifiedDay: '2026-08-02',
    });
    fixture.detectChanges();
  }

  it('opens with a 5 s "Przygotuj się" countdown naming the first exercise', () => {
    const player = el('training-player') as HTMLElement;
    expect(player.className).toContain('lh-player--prepare');
    expect(player.className).not.toContain('lh-player--work');
    expect(player.textContent).toContain('Przygotuj się');
    expect(player.querySelector('.lh-player__name')?.textContent?.trim()).toBe(
      'Deska',
    );
    expect(el('player-clock')?.textContent?.trim()).toBe('5');
    expect(player.querySelector('.lh-player__hint')?.textContent).toContain(
      'Tapnij, by zacząć od razu',
    );
    expect(player.querySelector('.lh-player__seg--current')).toBeNull();
  });

  it('tapping the screen during the countdown skips it into set 1', () => {
    startFirstSet();
    expect(el('training-player')?.className).toContain('lh-player--work');
    expect(el('player-clock')?.textContent?.trim()).toBe('0:10');
    expect(el('player-pause-veil')).toBeFalsy();
  });

  it('the pause button pauses the countdown and shows the pause veil', () => {
    byLabel('pauza').click();
    fixture.detectChanges();
    expect(el('player-pause-veil')).toBeTruthy();
    expect(el('training-player')?.className).toContain('lh-player--prepare');
  });

  it('labels the total remaining time "Zostało"', () => {
    expect(
      (fixture.nativeElement as HTMLElement).querySelector(
        '.lh-player__remain-label',
      )?.textContent,
    ).toBe('Zostało');
    expect(el('player-remaining')?.textContent?.trim()).toBe('−0:34');
  });

  it('the finished screen links back to the routine list', async () => {
    finishRoutine();
    const back = el('player-back-to-routines') as HTMLAnchorElement;
    expect(back).toBeTruthy();
    expect(back.textContent).toContain('Wróć do treningów');
    expect(back.getAttribute('href')).toBe('/training/routines');

    back.click();
    await fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/training/routines');
  });

  it('starts on the first exercise in the "work" phase, showing its duration', () => {
    startFirstSet();
    expect(el('training-player')?.className).toContain('lh-player--work');
    expect(el('player-clock')?.textContent?.trim()).toBe('0:10');
  });

  it('shows no exercise photo', () => {
    startFirstSet();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('img'),
    ).toBeNull();
  });

  it('tapping the screen pauses and shows the pause veil', () => {
    startFirstSet();
    (el('player-main') as HTMLElement).click();
    fixture.detectChanges();
    expect(el('player-pause-veil')).toBeTruthy();
  });

  it('the primary button toggles pause/resume', () => {
    startFirstSet();
    byLabel('pauza').click();
    fixture.detectChanges();
    expect(el('player-pause-veil')).toBeTruthy();
    byLabel('wznów').click();
    fixture.detectChanges();
    expect(el('player-pause-veil')).toBeFalsy();
  });

  it('"next" completes the current set and PATCHes itemsDone', () => {
    startFirstSet();
    byLabel('dalej').click();
    fixture.detectChanges();

    const req = httpMock.expectOne('/api/training/sessions/s1');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ itemsDone: ['i1'] });
    req.flush({ ...SESSION, itemsDone: ['i1'] });

    // now on item1's (0s) rest step
    expect(el('training-player')?.className).toContain('lh-player--rest');
    expect(el('training-player')?.textContent).toContain('Oddychaj');
  });

  it('advancing into a rep-based set shows the ✓ control instead of play/pause', () => {
    startFirstSet();
    byLabel('dalej').click();
    fixture.detectChanges();
    httpMock
      .expectOne('/api/training/sessions/s1')
      .flush({ ...SESSION, itemsDone: ['i1'] });

    byLabel('dalej').click();
    fixture.detectChanges();

    expect(el('training-player')?.className).toContain('lh-player--reps');
    expect(el('player-complete-set')).toBeTruthy();
    expect(el('player-clock')?.textContent?.trim()).toBe('×8');
  });

  it('"back" from a rep-based set returns to the previous exercise, skipping its rest, and un-checks it', () => {
    startFirstSet();
    byLabel('dalej').click(); // i1 done -> rest
    fixture.detectChanges();
    httpMock
      .expectOne('/api/training/sessions/s1')
      .flush({ ...SESSION, itemsDone: ['i1'] });
    byLabel('dalej').click(); // rest -> i2 (reps)
    fixture.detectChanges();

    byLabel('wstecz').click();
    fixture.detectChanges();

    const req = httpMock.expectOne('/api/training/sessions/s1');
    expect(req.request.body).toEqual({ itemsDone: [] });
    req.flush({ ...SESSION, itemsDone: [] });

    expect(el('training-player')?.className).toContain('lh-player--work');
    expect(el('player-clock')?.textContent?.trim()).toBe('0:10');
  });

  it('checking off the last rep-based set finishes the session and shows the completed screen', () => {
    startFirstSet();
    byLabel('dalej').click(); // i1 done -> rest
    fixture.detectChanges();
    httpMock
      .expectOne('/api/training/sessions/s1')
      .flush({ ...SESSION, itemsDone: ['i1'] });
    byLabel('dalej').click(); // rest -> i2 (reps)
    fixture.detectChanges();

    (el('player-complete-set') as HTMLButtonElement).click();
    fixture.detectChanges();

    const req = httpMock.expectOne('/api/training/sessions/s1');
    expect(req.request.body).toEqual({ itemsDone: ['i1', 'i2'] });
    req.flush({ ...SESSION, itemsDone: ['i1', 'i2'], complete: true });

    // The server confirmed completion → the finished screen loads the streak.
    httpMock
      .expectOne(
        (request) =>
          request.url === '/api/training/streak' && !request.params.has('type'),
      )
      .flush({
        type: null,
        current: 12,
        longest: 30,
        doneToday: true,
        lastQualifiedDay: '2026-08-02',
      });
    fixture.detectChanges();

    expect(el('training-player')).toBeFalsy();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Dzień zaliczony',
    );
    expect(el('player-streak')?.textContent).toContain(
      'Streak: 12 dni · rekord 30 dni',
    );
  });

  it('opens the help of the current exercise and pauses the clock', async () => {
    startFirstSet();
    (el('player-help') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(el('player-pause-veil')).toBeTruthy();
    const help = document.querySelector('[data-testid="exercise-help"]');
    expect(help).toBeTruthy();
    expect(help?.querySelector('img')).toBeNull();
  });
});
