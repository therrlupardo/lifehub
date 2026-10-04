import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CompetitionConfig, ladder, summarize } from './competition-ladder';
import { CompetitionStep } from './competition-step';

const CONFIG: CompetitionConfig = {
  zoneCount: 2,
  flashTracked: true,
  positionCount: 4,
};
const CONFIG_NO_FLASH: CompetitionConfig = {
  zoneCount: 1,
  flashTracked: false,
  positionCount: 3,
};

async function render(config = CONFIG, levels = [0, 0, 0, 0]) {
  const fixture = TestBed.createComponent(CompetitionStep);
  fixture.componentRef.setInput('config', config);
  fixture.componentRef.setInput('levels', levels);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture;
}

function el(fixture: ComponentFixture<CompetitionStep>, testid: string) {
  const found = (
    fixture.nativeElement as HTMLElement
  ).querySelector<HTMLElement>(`[data-testid="${testid}"]`);
  if (!found) throw new Error(`missing [data-testid="${testid}"]`);
  return found;
}

function els(fixture: ComponentFixture<CompetitionStep>, selector: string) {
  return (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
    selector,
  );
}

describe('CompetitionStep (readonly)', () => {
  it('renders inert segments and never emits levelChange', async () => {
    const fixture = TestBed.createComponent(CompetitionStep);
    fixture.componentRef.setInput('config', CONFIG);
    fixture.componentRef.setInput('levels', [3, 0, 0, 0]);
    fixture.componentRef.setInput('readonly', true);
    fixture.detectChanges();
    const emitted: unknown[] = [];
    fixture.componentInstance.levelChange.subscribe((e) => emitted.push(e));

    const seg = el(fixture, 'comp-seg-2-top') as HTMLButtonElement;
    expect(seg.disabled).toBe(true);
    (
      fixture.componentInstance as unknown as {
        onTap: (i: number, l: number) => void;
      }
    ).onTap(1, 3);
    expect(emitted).toEqual([]);
  });
});

describe('CompetitionStep', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CompetitionStep],
    }).compileComponents();
  });

  it('renders one row per positionCount and one segment per ladder rung', async () => {
    const fixture = await render();
    expect(els(fixture, '.lh-comp__row').length).toBe(CONFIG.positionCount);
    expect(els(fixture, '.lh-comp__seg').length).toBe(
      CONFIG.positionCount * ladder(CONFIG).length,
    );
    // Sanity check on the per-row testids.
    expect(el(fixture, 'comp-row-1')).toBeTruthy();
    expect(el(fixture, 'comp-pnum-1').textContent?.trim()).toBe('1');
  });

  it('hides the flash pill when flashTracked is false', async () => {
    const fixture = await render(CONFIG_NO_FLASH, [0, 0, 0]);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector(
        '[data-testid="comp-pill-flash"]',
      ),
    ).toBeNull();
  });

  it('shows the flash pill when flashTracked is true', async () => {
    const fixture = await render();
    expect(el(fixture, 'comp-pill-flash')).toBeTruthy();
  });

  it('tapping a rung above the current level fills up to it', async () => {
    const fixture = await render();
    const spy = vi.fn();
    fixture.componentInstance.levelChange.subscribe(spy);

    // Route 0 (row 1) is at level 0; tap "top" (z1,z2,top => lvl 3).
    el(fixture, 'comp-seg-1-top').click();

    expect(spy).toHaveBeenCalledWith({ index: 0, level: 3 });
  });

  it('tapping the currently-active rung steps the level down by one', async () => {
    const fixture = await render(CONFIG, [3, 0, 0, 0]);
    const spy = vi.fn();
    fixture.componentInstance.levelChange.subscribe(spy);

    el(fixture, 'comp-seg-1-top').click();

    expect(spy).toHaveBeenCalledWith({ index: 0, level: 2 });
  });

  it('marks every rung at or below the current level as filled (cascade)', async () => {
    const fixture = await render(CONFIG, [3, 0, 0, 0]);

    expect(el(fixture, 'comp-seg-1-z1').classList).toContain(
      'lh-comp__seg--fill',
    );
    expect(el(fixture, 'comp-seg-1-z2').classList).toContain(
      'lh-comp__seg--fill',
    );
    expect(el(fixture, 'comp-seg-1-top').classList).toContain(
      'lh-comp__seg--fill',
    );
    // Flash (level 4) is beyond the current level 3 — not filled.
    expect(el(fixture, 'comp-seg-1-flash').classList).not.toContain(
      'lh-comp__seg--fill',
    );

    // Untouched routes have no filled segments at all.
    expect(el(fixture, 'comp-seg-2-z1').classList).not.toContain(
      'lh-comp__seg--fill',
    );
  });

  it('applies the result-kind colour class alongside --fill', async () => {
    const fixture = await render(CONFIG, [4, 0, 0, 0]);
    expect(el(fixture, 'comp-seg-1-flash').classList).toContain(
      'lh-comp__seg--flash',
    );
    expect(el(fixture, 'comp-seg-1-top').classList).toContain(
      'lh-comp__seg--top',
    );
    expect(el(fixture, 'comp-seg-1-z1').classList).toContain(
      'lh-comp__seg--zone',
    );
  });

  it('reflects summarize() in the counter pills', async () => {
    const levels = [0, 1, 3, 4];
    const fixture = await render(CONFIG, levels);
    const expected = summarize(levels, CONFIG);

    expect(el(fixture, 'comp-pill-top').textContent).toContain(
      `${expected.top}`,
    );
    expect(el(fixture, 'comp-pill-top').textContent).toContain(
      `${CONFIG.positionCount}`,
    );
    expect(el(fixture, 'comp-pill-zones').textContent).toContain(
      `${expected.zones}`,
    );
    expect(el(fixture, 'comp-pill-flash').textContent).toContain(
      `${expected.flash}`,
    );
  });
});
