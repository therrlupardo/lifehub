import { Logger, NotFoundException } from '@nestjs/common';
import type { TaskRefResolver } from './task-ref-resolver';
import { TaskRefResolverRegistry } from './task-ref-resolver.registry';

const MONDAY = '2026-11-16';

const buildRegistry = () => {
  const routine = {
    kind: 'routine',
    resolve: jest.fn(
      async (userId: string, ids: readonly string[]) =>
        new Map(
          ids
            .filter((id) => id !== 'gone')
            .map((id) => [
              id,
              {
                title: `Rutyna ${id}`,
                url: `/training/routines/${id}`,
                doneDays: new Set(id === 'done' ? [MONDAY] : []),
              },
            ]),
        ),
    ),
    isAvailable: jest.fn(async (userId: string, id: string) => id !== 'gone'),
  } satisfies TaskRefResolver;
  return { registry: new TaskRefResolverRegistry([routine]), routine };
};

describe('TaskRefResolverRegistry', () => {
  it('resolves the distinct refs of a read in one call per kind', async () => {
    const { registry, routine } = buildRegistry();
    const done = { kind: 'routine', id: 'done' } as const;
    const open = { kind: 'routine', id: 'open' } as const;
    const gone = { kind: 'routine', id: 'gone' } as const;
    const range = { from: MONDAY, to: MONDAY };

    const refs = await registry.lookup(
      'u1',
      [done, done, open, gone, null],
      range,
    );

    expect(routine.resolve).toHaveBeenCalledTimes(1);
    expect(routine.resolve).toHaveBeenCalledWith(
      'u1',
      ['done', 'open', 'gone'],
      range,
    );
    expect(refs.view(done, MONDAY)).toEqual({
      kind: 'routine',
      id: 'done',
      title: 'Rutyna done',
      url: '/training/routines/done',
      done: true,
    });
    expect(refs.isDone(open, MONDAY)).toBe(false);
    expect(refs.view(gone, MONDAY)).toBeNull();
    expect(refs.target(null)).toBeNull();
    expect(refs.doneKeysOn(MONDAY)).toEqual(new Set(['routine:done']));
  });

  it('asks no resolver when there is nothing to resolve', async () => {
    const { registry, routine } = buildRegistry();

    await registry.lookup('u1', [null]);

    expect(routine.resolve).not.toHaveBeenCalled();
  });

  it('accepts a missing Odwołanie and rejects one the user cannot see', async () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const { registry } = buildRegistry();

    await expect(registry.assertAvailable('u1', undefined)).resolves.toBe(
      undefined,
    );
    await expect(registry.assertAvailable('u1', null)).resolves.toBe(undefined);
    await expect(
      registry.assertAvailable('u1', { kind: 'routine', id: 'open' }),
    ).resolves.toBe(undefined);
    await expect(
      registry.assertAvailable('u1', { kind: 'routine', id: 'gone' }),
    ).rejects.toThrow(NotFoundException);
  });
});
