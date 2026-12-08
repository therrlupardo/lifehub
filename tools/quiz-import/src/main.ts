// Jednorazowy import edycji quizu z YAML-a do pliku SQL (#139).
// Użycie: pnpm nx run quiz-import:run -- --source ~/Developer/quiz-pilkarski [--edition 2026]
// Plik SQL ląduje w `<source>/import/<edycja>.sql` (katalog w .gitignore repo quizu — repo lifehub
// jest publiczne, treść quizu nie może do niego trafić).

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { randomUUID } from 'node:crypto';
import { parse } from 'yaml';
import {
  BankFile,
  buildImport,
  ImportIssue,
  ImportPlan,
} from './lib/build-import';
import { ImportImageFile, renderImportSql } from './lib/render-sql';

const DEFAULT_EDITION = '2026';
const REPORT_PROMPT_LENGTH = 90;

function main(): number {
  const { values } = parseArgs({
    options: {
      source: { type: 'string' },
      edition: { type: 'string', default: DEFAULT_EDITION },
    },
  });
  if (!values.source) {
    console.error(
      'Brak --source <ścieżka do repo quiz-pilkarski>, np. --source ~/Developer/quiz-pilkarski',
    );
    return 2;
  }
  const sourceRoot = resolve(values.source.replace(/^~(?=\/|$)/, homedir()));
  const edition = values.edition;

  const parseErrors: ImportIssue[] = [];
  const bankDirectory = join(sourceRoot, 'pytania');
  const bankFiles: BankFile[] = readdirSync(bankDirectory)
    .filter((fileName) => fileName.endsWith('.yaml'))
    .sort()
    .map((fileName) => ({
      fileName,
      document: parseYaml(join(bankDirectory, fileName), fileName, parseErrors),
    }));
  const editionDocument = parseYaml(
    join(sourceRoot, 'quizy', edition, 'edycja.yaml'),
    'edycja',
    parseErrors,
  );
  if (parseErrors.length > 0) {
    printErrors(parseErrors);
    return 1;
  }

  const result = buildImport(bankFiles, editionDocument, randomUUID);
  if (!result.ok) {
    printErrors(result.errors);
    return 1;
  }

  const { plan } = result;
  const imageErrors: ImportIssue[] = [];
  const images = readImageFiles(plan, sourceRoot, imageErrors);
  if (imageErrors.length > 0) {
    printErrors(imageErrors);
    return 1;
  }
  const outputDirectory = join(sourceRoot, 'import');
  const outputPath = join(outputDirectory, `${edition}.sql`);
  const sql = renderImportSql(plan, new Date(), images);
  mkdirSync(outputDirectory, { recursive: true });
  writeFileSync(outputPath, sql, 'utf8');

  console.log(`Zapisano ${outputPath} (${Buffer.byteLength(sql)} B)`);
  console.log(`Zdjęcia: ${images.length}`);
  console.log(
    `Quiz ${plan.quiz.slug}: ${plan.questions.length} pytań w ${new Set(plan.placements.map((placement) => placement.sectionNumber)).size} sekcjach`,
  );
  const toVerify = plan.questions.filter(
    (question) => question.needsVerification,
  );
  printSection(
    `Do sprawdzenia (${toVerify.length})`,
    toVerify.map(
      (question) => `${question.sourceId} — ${shortenPrompt(question.prompt)}`,
    ),
  );
  printSection(
    'Pominięte pola',
    result.ignoredFields.map(
      ({ subject, message }) => `${subject}: ${message}`,
    ),
  );
  printSection(
    'Uwagi',
    result.warnings.map(({ subject, message }) => `${subject}: ${message}`),
  );
  return 0;
}

function parseYaml(
  path: string,
  subject: string,
  errors: ImportIssue[],
): unknown {
  try {
    return parse(readFileSync(path, 'utf8'));
  } catch (error) {
    errors.push({
      subject,
      message: `nie da się wczytać ${path}: ${error instanceof Error ? error.message : String(error)}`,
    });
    return undefined;
  }
}

/** Bajty zdjęć pytań z repo quizu — brak pliku przerywa import, jak każdy inny błąd. */
function readImageFiles(
  plan: ImportPlan,
  sourceRoot: string,
  errors: ImportIssue[],
): ImportImageFile[] {
  return plan.questions.flatMap((question) =>
    question.images.flatMap(({ role, path, mimeType }) => {
      try {
        const data = readFileSync(join(sourceRoot, path));
        return [{ questionId: question.id, role, mimeType, data }];
      } catch (error) {
        errors.push({
          subject: question.sourceId,
          message: `nie da się wczytać zdjęcia ${path}: ${error instanceof Error ? error.message : String(error)}`,
        });
        return [];
      }
    }),
  );
}

function printErrors(errors: ImportIssue[]): void {
  const bySubject = new Map<string, string[]>();
  for (const { subject, message } of errors) {
    bySubject.set(subject, [...(bySubject.get(subject) ?? []), message]);
  }
  console.error(
    `Import przerwany — ${errors.length} błędów w ${bySubject.size} miejscach. Nic nie zapisano.\n`,
  );
  for (const [subject, messages] of bySubject) {
    console.error(subject);
    for (const message of messages) {
      console.error(`  - ${message}`);
    }
  }
}

function shortenPrompt(prompt: string): string {
  return prompt.length <= REPORT_PROMPT_LENGTH
    ? prompt
    : `${prompt.slice(0, REPORT_PROMPT_LENGTH - 1).trimEnd()}…`;
}

function printSection(title: string, lines: string[]): void {
  console.log(`\n${title}:`);
  console.log(
    lines.length === 0
      ? '  (brak)'
      : lines.map((line) => `  ${line}`).join('\n'),
  );
}

process.exitCode = main();
