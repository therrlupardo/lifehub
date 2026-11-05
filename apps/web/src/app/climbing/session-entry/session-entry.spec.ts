import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  ConfirmationService,
  MessageService,
  type Confirmation,
} from 'primeng/api';
import { GradeScale, SessionDetail } from '../climbing.service';
import { SessionEntry } from './session-entry';

const SCALE: GradeScale = {
  id: 'scale-1',
  name: 'Murall',
  discipline: 'BOULDER',
  grades: [
    { id: 'g4', scaleId: 'scale-1', rank: 4, label: '4' },
    { id: 'g5', scaleId: 'scale-1', rank: 5, label: '5' },
  ],
};

const ROPE_SCALE: GradeScale = {
  id: 'scale-r',
  name: 'Francuska',
  discipline: 'ROPE',
  grades: [
    { id: 'r1', scaleId: 'scale-r', rank: 1, label: '6a' },
    { id: 'r2', scaleId: 'scale-r', rank: 2, label: '6b' },
  ],
};

describe('SessionEntry', () => {
  let httpMock: HttpTestingController;
  let messages: MessageService;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [SessionEntry],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNoopAnimations(),
        MessageService,
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
    messages = TestBed.inject(MessageService);
  });

  afterEach(() => httpMock.verify());

  /**
   * Renders the component and answers the initial scales request. The
   * httpResource fires inside an effect, so a `TestBed.tick()` must run before
   * the request is observable.
   */
  async function renderWithScales(scales = [SCALE]) {
    const fixture = TestBed.createComponent(SessionEntry);
    TestBed.tick(); // fire the httpResource request (runs in an effect)
    httpMock.expectOne('/api/climbing/scales').flush(scales);
    await fixture.whenStable(); // let the resource value settle (microtask)
    TestBed.tick(); // run the seeding effect + render step 1
    return fixture;
  }

  function el(fixture: ComponentFixture<SessionEntry>, testid: string) {
    const found = (
      fixture.nativeElement as HTMLElement
    ).querySelector<HTMLElement>(`[data-testid="${testid}"]`);
    if (!found) throw new Error(`missing [data-testid="${testid}"]`);
    return found;
  }

  function click(fixture: ComponentFixture<SessionEntry>, testid: string) {
    (
      el(fixture, testid).querySelector('button') ?? el(fixture, testid)
    ).click();
    TestBed.tick();
  }

  it('defaults to the first scale and shows step 1', async () => {
    const fixture = await renderWithScales();
    expect(el(fixture, 'step-1')).toBeTruthy();
    // First scale auto-selected → "Dalej" is enabled.
    expect(el(fixture, 'next-button').querySelector('button')?.disabled).toBe(
      false,
    );
  });

  it('posts a histogram session with the entered ascents', async () => {
    const fixture = await renderWithScales();

    click(fixture, 'next-button'); // → step 2
    click(fixture, 'inc-4');
    click(fixture, 'inc-4'); // grade "4" = 2
    click(fixture, 'inc-5'); // grade "5" = 1
    click(fixture, 'inc-special'); // Specjalne = 1

    expect(el(fixture, 'count-4').textContent?.trim()).toBe('2');
    expect(el(fixture, 'total-ascents').textContent).toContain('4');

    click(fixture, 'next-button'); // → step 3

    // Histogram renders a bar per non-zero bucket, widest = the busiest.
    const bars = el(fixture, 'summary').querySelectorAll<HTMLElement>(
      '.lh-hist__fill',
    );
    expect(bars.length).toBe(3);
    expect(bars[0].style.width).toBe('100%'); // grade "4" = 2 is the max

    const addSpy = vi.spyOn(messages, 'add');
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigateByUrl');

    click(fixture, 'save-button');

    const req = httpMock.expectOne('/api/climbing/sessions');
    const body = req.request.body;
    expect(body.format).toBe('HISTOGRAM');
    expect(body.discipline).toBeUndefined();
    expect(typeof body.date).toBe('string');
    expect(body.blocks).toEqual([
      {
        discipline: 'BOULDER',
        scaleId: 'scale-1',
        entries: [
          { gradeId: 'g4', count: 2 },
          { gradeId: 'g5', count: 1 },
          { gradeId: null, count: 1 },
        ],
      },
    ]);
    req.flush({ id: 'session-1' });

    // Success toast fires before the redirect to the history screen.
    expect(addSpy).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
    expect(navigateSpy).toHaveBeenCalledWith('/climbing/history');
  });

  it('decrement never goes below zero', async () => {
    const fixture = await renderWithScales();
    click(fixture, 'next-button');
    click(fixture, 'dec-4');
    expect(el(fixture, 'count-4').textContent?.trim()).toBe('0');
  });

  it('disables save when there are no ascents', async () => {
    const fixture = await renderWithScales();
    click(fixture, 'next-button'); // step 2
    click(fixture, 'next-button'); // step 3
    expect(el(fixture, 'save-button').querySelector('button')?.disabled).toBe(
      true,
    );
    httpMock.expectNone('/api/climbing/sessions');
  });

  describe('combined boulder + rope training (#67)', () => {
    type Combo = {
      model: {
        update: (fn: (m: { discipline: string }) => object) => void;
        (): { discipline: string; scaleIds: Record<string, string | null> };
      };
      setMode: (m: 'SCALE' | 'COMP') => void;
    };

    // Saving redirects to history; the test router has no such route.
    beforeEach(() => {
      vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    });

    function pickCombo(fixture: ComponentFixture<SessionEntry>) {
      const c = fixture.componentInstance as unknown as Combo;
      c.model.update((m) => ({ ...m, discipline: 'COMBO' }));
      TestBed.tick();
      return c;
    }

    function clickIn(
      fixture: ComponentFixture<SessionEntry>,
      block: string,
      testid: string,
    ) {
      const host = el(fixture, block).querySelector<HTMLElement>(
        `[data-testid="${testid}"]`,
      );
      if (!host) throw new Error(`missing ${testid} in ${block}`);
      (host.querySelector('button') ?? host).click();
      TestBed.tick();
    }

    it('seeds each discipline with its own scale and shows two scale pickers', async () => {
      const fixture = await renderWithScales([SCALE, ROPE_SCALE]);
      const c = pickCombo(fixture);

      expect(c.model().scaleIds).toEqual({
        BOULDER: 'scale-1',
        ROPE: 'scale-r',
      });
      expect(el(fixture, 'scale-select-BOULDER')).toBeTruthy();
      expect(el(fixture, 'scale-select-ROPE')).toBeTruthy();
    });

    it('renders boulder then rope blocks with subtotals and a breakdown', async () => {
      const fixture = await renderWithScales([SCALE, ROPE_SCALE]);
      pickCombo(fixture);
      click(fixture, 'next-button'); // → step 2

      const blocks = (fixture.nativeElement as HTMLElement).querySelectorAll(
        '[data-testid^="block-"]',
      );
      expect([...blocks].map((b) => b.getAttribute('data-testid'))).toEqual([
        'block-BOULDER',
        'block-ROPE',
      ]);

      clickIn(fixture, 'block-BOULDER', 'inc-4');
      clickIn(fixture, 'block-BOULDER', 'inc-5');
      clickIn(fixture, 'block-ROPE', 'inc-2');

      expect(el(fixture, 'subtotal-BOULDER').textContent).toContain('2');
      expect(el(fixture, 'subtotal-ROPE').textContent).toContain('1');
      expect(el(fixture, 'total-ascents').textContent).toContain('3');
      expect(el(fixture, 'total-breakdown').textContent).toMatch(
        /Boulder: 2\s*·\s*Lina: 1/,
      );
    });

    it('posts one block per discipline with shared time, kcal and note', async () => {
      const fixture = await renderWithScales([SCALE, ROPE_SCALE]);
      pickCombo(fixture);
      click(fixture, 'next-button'); // → step 2
      clickIn(fixture, 'block-BOULDER', 'inc-5');
      clickIn(fixture, 'block-ROPE', 'inc-2');
      clickIn(fixture, 'block-ROPE', 'inc-special');
      click(fixture, 'next-button'); // → step 3

      expect(el(fixture, 'summary-BOULDER').textContent).toContain('5');
      expect(
        el(fixture, 'summary-ROPE').querySelector('[data-testid="peak"]')
          ?.textContent,
      ).toBe('6b');

      click(fixture, 'save-button');
      const req = httpMock.expectOne('/api/climbing/sessions');
      expect(req.request.body.blocks).toEqual([
        {
          discipline: 'BOULDER',
          scaleId: 'scale-1',
          entries: [{ gradeId: 'g5', count: 1 }],
        },
        {
          discipline: 'ROPE',
          scaleId: 'scale-r',
          entries: [
            { gradeId: 'r2', count: 1 },
            { gradeId: null, count: 1 },
          ],
        },
      ]);
      req.flush({ id: 's-combo' });

      // "Remember the last training" covers the combined pick and both scales.
      expect(localStorage.getItem('lh.climbing.lastDiscipline')).toBe('COMBO');
      // A combined training remembers its own pair.
      expect(
        localStorage.getItem('lh.climbing.lastScaleId.COMBO.BOULDER'),
      ).toBe('scale-1');
      expect(localStorage.getItem('lh.climbing.lastScaleId.COMBO.ROPE')).toBe(
        'scale-r',
      );
    });

    it('drops an empty half — a combined pick with no rope saves boulder only', async () => {
      const fixture = await renderWithScales([SCALE, ROPE_SCALE]);
      pickCombo(fixture);
      click(fixture, 'next-button');
      clickIn(fixture, 'block-BOULDER', 'inc-4');
      click(fixture, 'next-button');
      click(fixture, 'save-button');

      const req = httpMock.expectOne('/api/climbing/sessions');
      expect(
        req.request.body.blocks.map(
          (b: { discipline: string }) => b.discipline,
        ),
      ).toEqual(['BOULDER']);
      req.flush({ id: 's1' });
    });

    it('restores the combined pick and per-discipline scales from the last training', async () => {
      localStorage.setItem('lh.climbing.lastDiscipline', 'COMBO');
      localStorage.setItem('lh.climbing.lastScaleId.COMBO.ROPE', 'scale-r');
      const fixture = await renderWithScales([SCALE, ROPE_SCALE]);
      const c = fixture.componentInstance as unknown as Combo;

      expect(c.model().discipline).toBe('COMBO');
      expect(c.model().scaleIds['ROPE']).toBe('scale-r');
    });

    it('defaults boulder to the Delta scale when nothing is remembered', async () => {
      const delta: GradeScale = {
        id: 'scale-delta',
        name: 'Delta',
        discipline: 'BOULDER',
        grades: [{ id: 'd1', scaleId: 'scale-delta', rank: 1, label: '1' }],
      };
      const fixture = await renderWithScales([SCALE, delta, ROPE_SCALE]);
      const c = fixture.componentInstance as unknown as Combo;

      expect(c.model().scaleIds).toEqual({
        BOULDER: 'scale-delta',
        ROPE: 'scale-r',
      });
    });

    it('a remembered boulder scale still wins over the Delta default', async () => {
      localStorage.setItem('lh.climbing.lastScaleId.BOULDER', 'scale-1');
      const delta: GradeScale = {
        id: 'scale-delta',
        name: 'Delta',
        discipline: 'BOULDER',
        grades: [],
      };
      const fixture = await renderWithScales([SCALE, delta]);
      const c = fixture.componentInstance as unknown as Combo;

      expect(c.model().scaleIds['BOULDER']).toBe('scale-1');
    });

    it('a combined training defaults to Delta + French, ignoring single-discipline memory', async () => {
      localStorage.setItem('lh.climbing.lastScaleId.BOULDER', 'scale-1');
      const delta: GradeScale = {
        id: 'scale-delta',
        name: 'Delta',
        discipline: 'BOULDER',
        grades: [],
      };
      const french: GradeScale = {
        id: 'scale-french',
        name: 'French',
        discipline: 'ROPE',
        grades: [],
      };
      const fixture = await renderWithScales([
        SCALE,
        delta,
        ROPE_SCALE,
        french,
      ]);
      const c = fixture.componentInstance as unknown as Combo;
      // Single boulder keeps the remembered scale…
      expect(c.model().scaleIds['BOULDER']).toBe('scale-1');

      // …switching to the combined pick re-seeds Delta + French.
      pickCombo(fixture);
      expect(c.model().scaleIds).toEqual({
        BOULDER: 'scale-delta',
        ROPE: 'scale-french',
      });
    });

    it('switching to COMP falls back to Boulder', async () => {
      const fixture = await renderWithScales([SCALE, ROPE_SCALE]);
      const c = pickCombo(fixture);
      c.setMode('COMP');
      expect(c.model().discipline).toBe('BOULDER');
    });
  });

  describe('competition mode', () => {
    it('defaults to SCALE mode with the training fields visible', async () => {
      const fixture = await renderWithScales();
      const component = fixture.componentInstance as unknown as {
        mode: () => string;
      };
      expect(component.mode()).toBe('SCALE');
      expect(el(fixture, 'discipline-select')).toBeTruthy();
      expect(el(fixture, 'scale-select')).toBeTruthy();
      expect(
        fixture.nativeElement.querySelector('[data-testid="comp-config"]'),
      ).toBeNull();
    });

    it('switching to COMP hides scale/discipline, shows the config panel, and forces BOULDER', async () => {
      const fixture = await renderWithScales();
      const component = fixture.componentInstance as unknown as {
        setMode: (m: 'SCALE' | 'COMP') => void;
        model: () => { discipline: string };
      };
      component.setMode('COMP');
      fixture.detectChanges();

      expect(
        fixture.nativeElement.querySelector(
          '[data-testid="discipline-select"]',
        ),
      ).toBeNull();
      expect(
        fixture.nativeElement.querySelector('[data-testid="scale-select"]'),
      ).toBeNull();
      expect(el(fixture, 'comp-config')).toBeTruthy();
      expect(component.model().discipline).toBe('BOULDER');
    });

    it('canLeaveStep1 is true in COMP mode without a scale chosen (name provided)', async () => {
      const fixture = await renderWithScales();
      const component = fixture.componentInstance as unknown as {
        setMode: (m: 'SCALE' | 'COMP') => void;
        canLeaveStep1: () => boolean;
        competitionName: { set: (v: string) => void };
      };
      component.setMode('COMP');
      component.competitionName.set('MP 2026');
      fixture.detectChanges();
      expect(component.canLeaveStep1()).toBe(true);
    });

    it('blocks leaving step 1 in COMP until a competition name is entered', async () => {
      const fixture = await renderWithScales();
      const component = fixture.componentInstance as unknown as {
        setMode: (m: 'SCALE' | 'COMP') => void;
        canLeaveStep1: () => boolean;
        competitionName: { set: (v: string) => void };
      };
      component.setMode('COMP');
      fixture.detectChanges();
      expect(component.canLeaveStep1()).toBe(false); // name empty
      component.competitionName.set('MP 2026');
      expect(component.canLeaveStep1()).toBe(true);
    });

    it('blocks leaving step 1 in COMP with a whitespace-only competition name', async () => {
      const fixture = await renderWithScales();
      const component = fixture.componentInstance as unknown as {
        setMode: (m: 'SCALE' | 'COMP') => void;
        canLeaveStep1: () => boolean;
        competitionName: { set: (v: string) => void };
      };
      component.setMode('COMP');
      fixture.detectChanges();
      component.competitionName.set('   ');
      expect(component.canLeaveStep1()).toBe(false);
      component.competitionName.set('MP 2026');
      expect(component.canLeaveStep1()).toBe(true);
    });

    it('entering step 2 in COMP generates levels of length positionCount', async () => {
      const fixture = await renderWithScales();
      const component = fixture.componentInstance as unknown as {
        setMode: (m: 'SCALE' | 'COMP') => void;
        levels: () => number[];
        config: () => { positionCount: number };
        competitionName: { set: (v: string) => void };
      };
      component.setMode('COMP');
      component.competitionName.set('MP 2026');
      fixture.detectChanges();
      click(fixture, 'next-button'); // → step 2

      expect(component.levels().length).toBe(component.config().positionCount);
      expect(component.levels().every((l) => l === 0)).toBe(true);
      expect(el(fixture, 'competition-step')).toBeTruthy();
    });

    it('setPositionCount ignores a null/0 emission (field-clear guard)', async () => {
      const fixture = await renderWithScales();
      const component = fixture.componentInstance as unknown as {
        setMode: (m: 'SCALE' | 'COMP') => void;
        setPositionCount: (n: number | null | undefined) => void;
        levels: () => number[];
        config: () => { positionCount: number };
        competitionName: { set: (v: string) => void };
      };
      component.setMode('COMP');
      component.competitionName.set('MP 2026');
      fixture.detectChanges();
      click(fixture, 'next-button'); // → step 2, seeds levels to positionCount

      const countBefore = component.config().positionCount;
      const levelsBefore = component.levels();

      component.setPositionCount(null);
      expect(component.config().positionCount).toBe(countBefore);
      expect(component.levels()).toEqual(levelsBefore);

      component.setPositionCount(0);
      expect(component.config().positionCount).toBe(countBefore);
      expect(component.levels()).toEqual(levelsBefore);
    });

    it('onLevelChange updates the levels signal', async () => {
      const fixture = await renderWithScales();
      const component = fixture.componentInstance as unknown as {
        setMode: (m: 'SCALE' | 'COMP') => void;
        onLevelChange: (c: { index: number; level: number }) => void;
        levels: () => number[];
        competitionName: { set: (v: string) => void };
      };
      component.setMode('COMP');
      component.competitionName.set('MP 2026');
      fixture.detectChanges();
      click(fixture, 'next-button'); // → step 2

      component.onLevelChange({ index: 0, level: 3 });
      expect(component.levels()[0]).toBe(3);
    });

    it('step 3 renders a comp-map square per route and tiles reflecting summarize', async () => {
      const fixture = await renderWithScales();
      const component = fixture.componentInstance as unknown as {
        setMode: (m: 'SCALE' | 'COMP') => void;
        onLevelChange: (c: { index: number; level: number }) => void;
        config: () => { positionCount: number };
        competitionName: { set: (v: string) => void };
      };
      component.setMode('COMP');
      component.competitionName.set('MP 2026');
      fixture.detectChanges();
      click(fixture, 'next-button'); // → step 2
      component.onLevelChange({ index: 0, level: 3 }); // top (zoneCount=2 → topLevel=3)
      fixture.detectChanges();
      click(fixture, 'next-button'); // → step 3

      const squares = el(fixture, 'comp-map').querySelectorAll(
        '.lh-comp-map__sq',
      );
      expect(squares.length).toBe(component.config().positionCount);
      expect(el(fixture, 'comp-tile-top').textContent).toContain('1/20');
      expect(el(fixture, 'comp-tile-zones').textContent).toContain('2');
    });

    it('submit() in COMP posts a competition session without blocks', async () => {
      const fixture = await renderWithScales();
      const component = fixture.componentInstance as unknown as {
        setMode: (m: 'SCALE' | 'COMP') => void;
        onLevelChange: (c: { index: number; level: number }) => void;
        config: () => { positionCount: number; zoneCount: number };
        competitionName: { set: (v: string) => void };
      };
      component.setMode('COMP');
      component.competitionName.set('MP 2026');
      fixture.detectChanges();
      click(fixture, 'next-button'); // → step 2
      component.onLevelChange({ index: 0, level: 3 }); // top, zoneCount 2
      fixture.detectChanges();
      click(fixture, 'next-button'); // → step 3

      const addSpy = vi.spyOn(messages, 'add');
      const router = TestBed.inject(Router);
      const navigateSpy = vi.spyOn(router, 'navigateByUrl');

      click(fixture, 'save-button');

      const req = httpMock.expectOne('/api/climbing/sessions');
      const body = req.request.body;
      expect(body.format).toBe('COMPETITION');
      expect(body.name).toBe('MP 2026');
      expect(body.compConfig).toEqual(component.config());
      expect(body.competitionEntries.length).toBe(
        component.config().positionCount,
      );
      expect(body.competitionEntries[0]).toEqual({
        position: 1,
        zonesReached: 2,
        top: true,
        flash: false,
      });
      expect(body.blocks).toBeUndefined();
      req.flush({ id: 'session-2' });

      expect(addSpy).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'success' }),
      );
      expect(navigateSpy).toHaveBeenCalledWith('/climbing/history');
    });
  });
});

@Component({ template: '' })
class HistoryStub {}

describe('SessionEntry — editing a saved session (#94)', () => {
  let httpMock: HttpTestingController;
  let harness: RouterTestingHarness;

  const COMBO_SESSION: SessionDetail = {
    id: 'sess-1',
    date: '2026-05-01T18:30:00.000Z',
    discipline: null,
    format: 'HISTOGRAM',
    name: null,
    compConfig: null,
    durationMin: 95,
    kcal: 600,
    notes: 'stara notatka',
    blocks: [
      {
        discipline: 'BOULDER',
        scaleId: 'scale-1',
        entries: [
          { gradeId: 'g5', count: 3 },
          { gradeId: null, count: 1 },
        ],
      },
      {
        discipline: 'ROPE',
        scaleId: 'scale-r',
        entries: [{ gradeId: 'r2', count: 2 }],
      },
    ],
    competitionEntries: [],
  };

  const COMP_SESSION: SessionDetail = {
    id: 'comp-1',
    date: '2026-04-12T10:00:00.000Z',
    discipline: 'BOULDER',
    format: 'COMPETITION',
    name: 'MP 2026',
    compConfig: { zoneCount: 1, flashTracked: false, positionCount: 2 },
    durationMin: null,
    kcal: null,
    notes: null,
    blocks: [],
    competitionEntries: [
      { position: 1, zonesReached: 1, top: true, flash: false },
      { position: 2, zonesReached: 1, top: false, flash: false },
    ],
  };

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideRouter([
          { path: 'climbing/sessions/:id/edit', component: SessionEntry },
          { path: 'climbing/history', component: HistoryStub },
        ]),
        MessageService,
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => httpMock.verify());

  // region helpers
  function el(testid: string): HTMLElement {
    const found = (
      harness.routeNativeElement as HTMLElement
    ).querySelector<HTMLElement>(`[data-testid="${testid}"]`);
    if (!found) throw new Error(`missing [data-testid="${testid}"]`);
    return found;
  }

  function click(testid: string): void {
    (el(testid).querySelector('button') ?? el(testid)).click();
    TestBed.tick();
  }

  /** Opens the edit route and answers the scales + session requests. */
  async function openEdit(session: SessionDetail): Promise<void> {
    await harness.navigateByUrl(`/climbing/sessions/${session.id}/edit`);
    TestBed.tick();
    httpMock.expectOne('/api/climbing/scales').flush([SCALE, ROPE_SCALE]);
    httpMock.expectOne(`/api/climbing/sessions/${session.id}`).flush(session);
    await harness.fixture.whenStable();
    TestBed.tick();
  }
  // endregion

  it('prefills a combined session and saves it with PUT, keeping its time', async () => {
    await openEdit(COMBO_SESSION);
    const navigateSpy = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');

    click('step-tab-2');
    expect(el('count-5').textContent?.trim()).toBe('3');
    click('inc-5'); // grade "5" → 4

    click('step-tab-3');
    expect(el('save-button').textContent).toContain('Zapisz zmiany');
    click('save-button');

    const req = httpMock.expectOne('/api/climbing/sessions/sess-1');
    expect(req.request.method).toBe('PUT');
    const body = req.request.body;
    expect(body.date).toBe(COMBO_SESSION.date);
    expect(body.durationMin).toBe(95);
    expect(body.kcal).toBe(600);
    expect(body.notes).toBe('stara notatka');
    expect(body.blocks).toEqual([
      {
        discipline: 'BOULDER',
        scaleId: 'scale-1',
        entries: [
          { gradeId: 'g5', count: 4 },
          { gradeId: null, count: 1 },
        ],
      },
      {
        discipline: 'ROPE',
        scaleId: 'scale-r',
        entries: [{ gradeId: 'r2', count: 2 }],
      },
    ]);
    req.flush({ id: 'sess-1' });

    expect(navigateSpy).toHaveBeenCalledWith(
      '/climbing/history?session=sess-1',
    );
    // An edit is not "the last training" — nothing is remembered.
    expect(localStorage.length).toBe(0);
  });

  it('prefills a competition and saves its results with PUT', async () => {
    await openEdit(COMP_SESSION);

    click('step-tab-3');
    click('save-button');

    const req = httpMock.expectOne('/api/climbing/sessions/comp-1');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(
      expect.objectContaining({
        format: 'COMPETITION',
        name: 'MP 2026',
        compConfig: COMP_SESSION.compConfig,
        competitionEntries: COMP_SESSION.competitionEntries,
      }),
    );
    req.flush({ id: 'comp-1' });
  });

  it('deletes the session after confirmation', async () => {
    await openEdit(COMBO_SESSION);
    const confirmation =
      harness.routeDebugElement?.injector.get(ConfirmationService);
    if (!confirmation) throw new Error('missing ConfirmationService');
    vi.spyOn(confirmation, 'confirm').mockImplementation(
      (options: Confirmation) => {
        options.accept?.();
        return confirmation;
      },
    );
    const navigateSpy = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');

    click('step-tab-3');
    click('delete-button');

    const req = httpMock.expectOne('/api/climbing/sessions/sess-1');
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
    expect(navigateSpy).toHaveBeenCalledWith('/climbing/history');
  });

  it('shows a load error instead of the form when the session is missing', async () => {
    await harness.navigateByUrl('/climbing/sessions/missing/edit');
    TestBed.tick();
    httpMock.expectOne('/api/climbing/scales').flush([SCALE]);
    httpMock
      .expectOne('/api/climbing/sessions/missing')
      .flush('Not found', { status: 404, statusText: 'Not Found' });
    await harness.fixture.whenStable();
    TestBed.tick();

    expect(el('edit-load-error')).toBeTruthy();
    expect(() => el('step-1')).toThrow();
  });
});
