// Ręczna walidacja (bez zod, #138): czytnik zbiera błędy po polsku z pełną ścieżką pola
// i zwraca odczytaną wartość albo undefined, żeby jedno przejście zgłosiło wszystkie błędy naraz.

export type ContentRecord = Record<string, unknown>;

export class ContentReader {
  readonly errors: string[] = [];

  fail(path: string, message: string): undefined {
    this.errors.push(`${path}: ${message}`);
    return undefined;
  }

  /** Obiekt z dokładnie dozwolonymi kluczami — nieznany klucz to błąd (schemat jest ścisły). */
  record(
    value: unknown,
    path: string,
    allowedKeys: readonly string[],
  ): ContentRecord | undefined {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return this.fail(path, 'oczekiwano obiektu');
    }
    const record = value as ContentRecord;
    for (const key of Object.keys(record)) {
      if (!allowedKeys.includes(key)) {
        this.fail(`${path}.${key}`, 'nieznane pole');
      }
    }
    return record;
  }

  text(value: unknown, path: string): string | undefined {
    if (typeof value !== 'string' || value.trim() === '') {
      return this.fail(path, 'oczekiwano niepustego tekstu');
    }
    return value;
  }

  optionalText(value: unknown, path: string): string | undefined {
    return value === undefined ? undefined : this.text(value, path);
  }

  integer(
    value: unknown,
    path: string,
    minimum: number,
    maximum = Number.MAX_SAFE_INTEGER,
  ): number | undefined {
    if (typeof value !== 'number' || !Number.isInteger(value)) {
      return this.fail(path, 'oczekiwano liczby całkowitej');
    }
    if (value < minimum || value > maximum) {
      return this.fail(path, `oczekiwano liczby od ${minimum} do ${maximum}`);
    }
    return value;
  }

  optionalBoolean(value: unknown, path: string): boolean | undefined {
    if (value === undefined) {
      return undefined;
    }
    if (typeof value !== 'boolean') {
      return this.fail(path, 'oczekiwano true albo false');
    }
    return value;
  }

  list(
    value: unknown,
    path: string,
    minimum: number,
    maximum = Number.MAX_SAFE_INTEGER,
  ): unknown[] | undefined {
    if (!Array.isArray(value)) {
      return this.fail(path, 'oczekiwano listy');
    }
    if (value.length < minimum || value.length > maximum) {
      const range =
        minimum === maximum
          ? `dokładnie ${minimum}`
          : maximum === Number.MAX_SAFE_INTEGER
            ? `co najmniej ${minimum}`
            : `od ${minimum} do ${maximum}`;
      return this.fail(
        path,
        `oczekiwano ${range} pozycji, jest ${value.length}`,
      );
    }
    return value;
  }

  textList(
    value: unknown,
    path: string,
    minimum: number,
    maximum?: number,
  ): string[] | undefined {
    const items = this.list(value, path, minimum, maximum);
    if (!items) {
      return undefined;
    }
    const texts = items.map((item, index) =>
      this.text(item, `${path}[${index}]`),
    );
    return texts.every((text) => text !== undefined) ? texts : undefined;
  }
}
