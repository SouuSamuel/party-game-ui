import test from 'node:test';
import { charadesDuplicateTerms, charadesTerms } from '../src/games/charades/content';
import { MIN_TOTAL_TERMS, validateCharadesTerms } from '../src/games/charades/validation';

test('charades content validates with hand-picked unique terms', () => {
  const report = validateCharadesTerms(charadesTerms);
  if (!report.valid) {
    throw new Error(report.errors.join('\n'));
  }
  if (report.totalTerms < MIN_TOTAL_TERMS) {
    throw new Error(`Expected at least ${MIN_TOTAL_TERMS} terms, received ${report.totalTerms}`);
  }
});

test('charades content has no repeated terms across categories', () => {
  if (charadesDuplicateTerms.length > 0) {
    throw new Error(`Termos repetidos: ${charadesDuplicateTerms.join(', ')}`);
  }
});
