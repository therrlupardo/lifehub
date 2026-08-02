import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { GradeScale } from '../climbing.service';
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
    expect(body.scaleId).toBe('scale-1');
    expect(body.discipline).toBe('BOULDER');
    expect(typeof body.date).toBe('string');
    expect(body.entries).toEqual([
      { gradeId: 'g4', count: 2 },
      { gradeId: 'g5', count: 1 },
      { gradeId: null, count: 1 },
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

    it('submit() in COMP posts a competition session and skips scaleId', async () => {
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
      expect(body.scaleId).toBeUndefined();
      req.flush({ id: 'session-2' });

      expect(addSpy).toHaveBeenCalledWith(
        expect.objectContaining({ severity: 'success' }),
      );
      expect(navigateSpy).toHaveBeenCalledWith('/climbing/history');
    });
  });
});
