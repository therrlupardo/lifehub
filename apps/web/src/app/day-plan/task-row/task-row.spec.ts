import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { TaskRefView } from '@lifehub/domain';
import { makeTask } from '../day-plan.fixture';
import { TaskRow } from './task-row';

const REF: TaskRefView = {
  kind: 'routine',
  id: 'r1',
  title: 'Rozciąganie 15 min',
  url: '/training/routines/r1',
  done: false,
};

describe('TaskRow', () => {
  async function render(
    refAction?: 'link' | 'preview',
  ): Promise<ComponentFixture<TaskRow>> {
    await TestBed.configureTestingModule({
      imports: [TaskRow],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(TaskRow);
    fixture.componentRef.setInput(
      'task',
      makeTask({ id: 'stretch', title: 'Rozciąganie wieczorne', ref: REF }),
    );
    fixture.componentRef.setInput('permissions', {
      tick: true,
      skip: false,
      edit: false,
    });
    if (refAction) fixture.componentRef.setInput('refAction', refAction);
    await fixture.whenStable();
    return fixture;
  }

  function byTestId(fixture: ComponentFixture<TaskRow>, id: string) {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      `[data-testid="${id}"]`,
    );
  }

  it("links the Odwołanie to its routine's start screen by default", async () => {
    const fixture = await render();

    const open = byTestId(fixture, 'task-row-ref-open');
    expect(open?.getAttribute('href')).toBe('/training/routines/r1');
    expect(open?.getAttribute('title')).toBe('Otwórz rutynę');
    expect(byTestId(fixture, 'task-row-ref-preview')).toBeNull();
  });

  it('asks the host to preview the Odwołanie instead of linking, in preview mode', async () => {
    const fixture = await render('preview');
    const previewed: TaskRefView[] = [];
    fixture.componentInstance.refPreviewed.subscribe((ref) =>
      previewed.push(ref),
    );

    expect(byTestId(fixture, 'task-row-ref-open')).toBeNull();
    const preview = byTestId(fixture, 'task-row-ref-preview');
    const button = preview?.querySelector('button');
    expect(button?.getAttribute('aria-label')).toBe(
      'Podgląd rutyny: Rozciąganie 15 min',
    );
    expect(preview?.querySelector('.pi-eye')).not.toBeNull();
    expect(preview?.querySelector('a')).toBeNull();

    button?.click();
    expect(previewed).toEqual([REF]);
  });
});
