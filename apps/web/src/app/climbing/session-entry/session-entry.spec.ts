import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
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

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [SessionEntry],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideNoopAnimations(),
      ],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  /** Renders the component and answers the initial scales request. */
  async function renderWithScales(scales = [SCALE]) {
    const fixture = TestBed.createComponent(SessionEntry);
    await fixture.whenStable();
    httpMock.expectOne('/api/climbing/scales').flush(scales);
    await fixture.whenStable();
    return fixture;
  }

  function el(fixture: ComponentFixture<SessionEntry>, testid: string) {
    const found = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      `[data-testid="${testid}"]`,
    );
    if (!found) throw new Error(`missing [data-testid="${testid}"]`);
    return found;
  }

  async function click(
    fixture: ComponentFixture<SessionEntry>,
    testid: string,
  ) {
    (el(fixture, testid).querySelector('button') ?? el(fixture, testid)).click();
    await fixture.whenStable();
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

    await click(fixture, 'next-button'); // → step 2
    await click(fixture, 'inc-4');
    await click(fixture, 'inc-4'); // grade "4" = 2
    await click(fixture, 'inc-5'); // grade "5" = 1
    await click(fixture, 'inc-special'); // Specjalne = 1

    expect(el(fixture, 'count-4').textContent?.trim()).toBe('2');
    expect(el(fixture, 'total-ascents').textContent).toContain('4');

    await click(fixture, 'next-button'); // → step 3
    await click(fixture, 'save-button');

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
  });

  it('decrement never goes below zero', async () => {
    const fixture = await renderWithScales();
    await click(fixture, 'next-button');
    await click(fixture, 'dec-4');
    expect(el(fixture, 'count-4').textContent?.trim()).toBe('0');
  });

  it('disables save when there are no ascents', async () => {
    const fixture = await renderWithScales();
    await click(fixture, 'next-button'); // step 2
    await click(fixture, 'next-button'); // step 3
    expect(el(fixture, 'save-button').querySelector('button')?.disabled).toBe(
      true,
    );
    httpMock.expectNone('/api/climbing/sessions');
  });
});
