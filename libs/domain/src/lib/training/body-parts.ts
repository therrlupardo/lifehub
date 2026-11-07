/**
 * Body parts an exercise works or stretches — a small fixed set, coarse enough
 * for a phone filter in the exercise picker and fine enough to tell a calf
 * stretch from a hamstring one. Chosen for home stretching, strength and
 * hangboard training: fingers belong with the forearms (hangboard), feet with
 * the calves, and the hip group covers flexors, adductors and abductors. The
 * keys are stored in `Exercise.bodyParts` (seed migrations map the Free
 * Exercise DB muscles onto them); the labels are what the app shows.
 */
export type BodyPart =
  | 'neck'
  | 'shoulders'
  | 'chest'
  | 'back'
  | 'arms'
  | 'forearms'
  | 'core'
  | 'hips'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'calves';

/** Every body part with its Polish label, head to toe (display order). */
export const BODY_PARTS: readonly { key: BodyPart; label: string }[] = [
  { key: 'neck', label: 'Szyja' },
  { key: 'shoulders', label: 'Barki' },
  { key: 'chest', label: 'Klatka piersiowa' },
  { key: 'back', label: 'Plecy' },
  { key: 'arms', label: 'Ramiona' },
  { key: 'forearms', label: 'Przedramiona i palce' },
  { key: 'core', label: 'Brzuch' },
  { key: 'hips', label: 'Biodra' },
  { key: 'glutes', label: 'Pośladki' },
  { key: 'quads', label: 'Przód ud' },
  { key: 'hamstrings', label: 'Tył ud' },
  { key: 'calves', label: 'Łydki i stopy' },
];

/** Narrows an untrusted value (query string, request body) to a `BodyPart`. */
export function isBodyPart(value: unknown): value is BodyPart {
  return BODY_PARTS.some((part) => part.key === value);
}
