import { TestBed } from '@angular/core/testing';
import { CompetitionMap } from './competition-map';

describe('CompetitionMap', () => {
  function render(interactive: boolean) {
    const fixture = TestBed.createComponent(CompetitionMap);
    fixture.componentRef.setInput('config', {
      zoneCount: 1,
      flashTracked: false,
      positionCount: 3,
    });
    fixture.componentRef.setInput('levels', [2, 1, 0]); // top, zona, nic
    fixture.componentRef.setInput('interactive', interactive);
    fixture.detectChanges();
    return fixture;
  }

  it('renders one coloured tile per route', () => {
    const el = render(false).nativeElement as HTMLElement;
    const squares = el.querySelectorAll('.lh-comp-map__sq');
    expect([...squares].map((s) => s.textContent?.trim())).toEqual([
      '1',
      '2',
      '3',
    ]);
    expect(squares[0].classList).toContain('lh-comp-map__sq--top');
    expect(squares[1].classList).toContain('lh-comp-map__sq--zone');
    expect(el.querySelector('button')).toBeNull();
  });

  it('emits the route position when an interactive square is clicked', () => {
    const fixture = render(true);
    const clicked: number[] = [];
    fixture.componentInstance.squareClick.subscribe((p) => clicked.push(p));
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('[data-testid="comp-square-2"]')
      ?.click();
    expect(clicked).toEqual([2]);
  });
});
