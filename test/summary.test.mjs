import assert from 'node:assert/strict';
import test from 'node:test';
import { clipText, composeTurnSummary, extractSummaryBlock, isSummaryMarker, summaryTexts } from '../src/summary.js';

test('the marker is read only at the start of a line', () => {
  assert.equal(isSummaryMarker('Resumo: subi a tag'), true);
  assert.equal(isSummaryMarker('Resumo'), true);
  assert.equal(isSummaryMarker('**Resumo:** subi a tag'), true);
  assert.equal(isSummaryMarker('## Resumo'), true);
  assert.equal(isSummaryMarker('  Resumen: todo listo'), true);
  assert.equal(isSummaryMarker('o resumo: nada aqui'), false);
  assert.equal(isSummaryMarker('Um resumo do que aconteceu'), false);
});

test('the block runs from the marker to the end of that message', () => {
  const text = ['Subi a 0.4.0 e testei.', '', 'Resumo: pin atualizado, restart pendente.'].join('\n');
  assert.equal(extractSummaryBlock(text), 'pin atualizado, restart pendente.');
});

test('the block starts on the marker line when the text continues there', () => {
  const text = 'Resumo: primeira linha\nsegunda linha\nterceira linha';
  assert.equal(extractSummaryBlock(text), 'primeira linha\nsegunda linha\nterceira linha');
});

test('a marker with nothing under it is not a block', () => {
  assert.equal(extractSummaryBlock('Resumo:'), null);
  assert.equal(extractSummaryBlock('Resumo:\n   \n'), null);
});

test('a trailing section separator does not leak into the block', () => {
  const text = 'Resumo: feito\n---';
  assert.equal(extractSummaryBlock(text), 'feito');
});

test('English and Spanish markers are accepted', () => {
  assert.equal(extractSummaryBlock('Summary: shipped'), 'shipped');
  assert.equal(extractSummaryBlock('Resumen: listo'), 'listo');
});

test('a turn with a block sends the block and nothing else', () => {
  const summary = composeTurnSummary({
    texts: ['Vou verificar o perfil.\n\nEditando o pin e rodando a suíte.', 'Tudo verde.\n\nResumo: pin e changelog atualizados.'],
    label: 'release 0.4.0',
    locale: 'pt-BR',
    maxChars: 600,
  });
  assert.equal(summary.mode, 'block');
  assert.equal(summary.text, '*release 0.4.0*\npin e changelog atualizados.');
});

test('the last block wins when the model wrote more than one', () => {
  const summary = composeTurnSummary({
    texts: ['Resumo: primeiro palpite', 'depois\n\nResumo: o certo'],
    locale: 'pt-BR',
  });
  assert.equal(summary.text, 'o certo');
});

test('a short reply is its own summary, with no pointer line', () => {
  const summary = composeTurnSummary({ texts: ['Feito, nada a reportar.'], locale: 'pt-BR', maxChars: 600 });
  assert.equal(summary.mode, 'whole');
  assert.equal(summary.text, 'Feito, nada a reportar.');
});

test('a long reply without a block is cut and points at the interface', () => {
  const long = `${'palavra '.repeat(200)}fim.`;
  const summary = composeTurnSummary({ texts: [long], locale: 'pt-BR', maxChars: 200 });
  assert.equal(summary.mode, 'digest');
  assert.match(summary.text, /_\(resposta completa no DSH web\)_$/);
  assert.ok(summary.text.length <= 200 + 40, `expected a short summary, got ${summary.text.length} chars`);
  assert.doesNotMatch(summary.text, /palavra palavra palavra palavra palavra palavra palavra palavra palavra palavra palavra$/);
});

test('the pointer is localized', () => {
  const long = 'x '.repeat(500);
  assert.match(composeTurnSummary({ texts: [long], locale: 'en', maxChars: 120 }).text, /full reply in the DSH web interface/);
  assert.match(composeTurnSummary({ texts: [long], locale: 'es', maxChars: 120 }).text, /respuesta completa en el DSH web/);
});

test('a block longer than the ceiling is cut at a word boundary', () => {
  const long = `Resumo: ${'conteudo '.repeat(200)}`;
  const summary = composeTurnSummary({ texts: [long], locale: 'pt-BR', maxChars: 100 });
  assert.equal(summary.mode, 'block');
  assert.ok(summary.text.length <= 110, `expected a clipped block, got ${summary.text.length} chars`);
  assert.match(summary.text, /…$/);
});

test('an empty turn produces no message', () => {
  assert.deepEqual(composeTurnSummary({ texts: [], locale: 'pt-BR' }), { text: '', mode: 'none' });
  assert.deepEqual(composeTurnSummary({ texts: ['   ', ''], locale: 'pt-BR' }), { text: '', mode: 'none' });
});

test('the label is dropped when there is none', () => {
  const summary = composeTurnSummary({ texts: ['ok'], locale: 'pt-BR' });
  assert.equal(summary.text, 'ok');
});

test('clipText keeps short text untouched and never returns a bare cut word', () => {
  assert.equal(clipText('curto', 100), 'curto');
  const clipped = clipText('uma frase com varias palavras seguidas', 20);
  assert.match(clipped, /…$/);
  assert.ok(clipped.length <= 20);
});

test('the pointer bank falls back to Portuguese for an unknown locale', () => {
  assert.match(summaryTexts('xx-YY').pointer, /DSH web/);
});
