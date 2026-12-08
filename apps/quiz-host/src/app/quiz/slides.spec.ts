import { FICTIONAL_QUIZ } from '../testing/fictional-quiz';
import { buildSlides, findSlideIndex, sectionStartIndex } from './slides';

describe('slides', () => {
  const slides = buildSlides(FICTIONAL_QUIZ);
  const paths = slides.map((slide) => slide.path.join('/'));

  it('plays each section as covers, questions, answers turn, answers', () => {
    expect(paths.slice(0, 14)).toEqual([
      '',
      '1',
      '1/1',
      '1/2',
      '1/3',
      '1/4',
      '1/5',
      '1/odp',
      '1/odp/1',
      '1/odp/2',
      '1/odp/3',
      '1/odp/4',
      '1/odp/5',
      '2',
    ]);
    expect(paths[paths.length - 1]).toBe('koniec');
    expect(slides).toHaveLength(1 + 2 * (2 + 2 * 5) + 1);
  });

  it('finds a slide by its path and rejects unknown positions', () => {
    expect(findSlideIndex(slides, ['2', 'odp', '3'])).toBe(
      paths.indexOf('2/odp/3'),
    );
    expect(findSlideIndex(slides, ['9', '1'])).toBe(-1);
    expect(findSlideIndex(slides, ['1', '99'])).toBe(-1);
  });

  it('Home goes to the section cover, or to the answers turn from an answer', () => {
    expect(sectionStartIndex(slides, paths.indexOf('1/4'))).toBe(
      paths.indexOf('1'),
    );
    expect(sectionStartIndex(slides, paths.indexOf('2/odp/2'))).toBe(
      paths.indexOf('2/odp'),
    );
    expect(sectionStartIndex(slides, paths.indexOf('koniec'))).toBe(0);
  });
});
