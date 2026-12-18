import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clipText,
  closingParagraph,
  composeTurnSummary,
  extractSummaryBlock,
  isSummaryMarker,
  paragraphsOf,
} from '../dist/summary.js';

test('a labelled block is still read, for a model that writes one anyway', () => {
  assert.equal(isSummaryMarker('Resumo: subi a tag'), true);
  assert.equal(isSummaryMarker('**Summary:** shipped'), true);
  assert.equal(isSummaryMarker('o resumo: nada aqui'), false);
  assert.equal(extractSummaryBlock('Subi a 0.4.0.\n\nResumo: pin atualizado, restart pendente.'), 'pin atualizado, restart pendente.');
  assert.equal(extractSummaryBlock('Resumo: primeira linha\nsegunda linha'), 'primeira linha\nsegunda linha');
  assert.equal(extractSummaryBlock('Resumo:'), null);
});

test('paragraphs ignore separators, headings and empty lines', () => {
  const text = ['## Plano', 'Primeiro parágrafo.', '---', 'Segundo parágrafo.'].join('\n\n');
  assert.deepEqual(paragraphsOf(text), ['Primeiro parágrafo.', 'Segundo parágrafo.']);
});

test('the closing paragraph is the last one, unless it is a question', () => {
  assert.equal(closingParagraph('Um.\n\nDois.'), 'Dois.');
  assert.equal(closingParagraph('Publiquei a 0.4.0 e testei.\n\nQuer que eu faça mais alguma coisa?'), 'Publiquei a 0.4.0 e testei.');
  assert.equal(closingParagraph('Só uma pergunta?'), 'Só uma pergunta?');
  assert.equal(closingParagraph('   '), null);
});

test('a short single-paragraph reply is its own summary, with nothing withheld', () => {
  const summary = composeTurnSummary({ texts: ['Feito, nada a reportar.'], maxChars: 600 });
  assert.equal(summary.mode, 'whole');
  assert.equal(summary.text, 'Feito, nada a reportar.');
  assert.equal(summary.withheld, false);
});

test('a long reply closes with its last paragraph, which reads on its own', () => {
  const texts = [
    ['Vou verificar o pin do perfil.', 'Editando o package.json e rodando a suíte.'].join('\n\n'),
    ['Suíte verde, 183 casos.', 'Release publicado e pin movido para 0.4.1.'].join('\n\n'),
  ];
  const summary = composeTurnSummary({ texts, maxChars: 600 });
  assert.equal(summary.mode, 'closing');
  assert.equal(summary.text, 'Release publicado e pin movido para 0.4.1.');
  assert.equal(summary.withheld, true, 'the rest of the reply stays in the interface');
});

test('a trailing question is skipped so the chat gets the outcome', () => {
  const text = ['Refiz o cálculo do orçamento.', 'O total ficou em R$ 1.240.', 'Quer que eu mande para a Thaís?'].join('\n\n');
  const summary = composeTurnSummary({ texts: [text], maxChars: 600 });
  assert.equal(summary.text, 'O total ficou em R$ 1.240.');
});

test('a labelled block wins and never carries the label to the chat', () => {
  const text = ['Explicação longa.', '', 'Resumo: pin atualizado e release publicado.'].join('\n');
  const summary = composeTurnSummary({ texts: [text], maxChars: 600 });
  assert.equal(summary.mode, 'block');
  assert.equal(summary.text, 'pin atualizado e release publicado.');
  assert.doesNotMatch(summary.text, /Resumo/);
  assert.equal(summary.withheld, true);
});

test('a reply with no usable closing is cut and marked as withheld', () => {
  const long = `Primeiro parágrafo. ${'palavra '.repeat(200)}\n\n${'conteudo '.repeat(200)}`;
  const summary = composeTurnSummary({ texts: [long], maxChars: 150 });
  assert.equal(summary.mode, 'digest');
  assert.ok(summary.text.length <= 160, `expected a clipped body, got ${summary.text.length} chars`);
  assert.match(summary.text, /…$/);
  assert.equal(summary.withheld, true);
});

test('the ceiling is applied to the labelled block too', () => {
  const text = `Resumo: ${'conteudo '.repeat(200)}`;
  const summary = composeTurnSummary({ texts: [text], maxChars: 100 });
  assert.equal(summary.mode, 'block');
  assert.ok(summary.text.length <= 110, `expected a clipped block, got ${summary.text.length} chars`);
});

test('an empty turn produces no message', () => {
  assert.deepEqual(composeTurnSummary({ texts: [], maxChars: 600 }), { text: '', mode: 'none', withheld: false });
  assert.deepEqual(composeTurnSummary({ texts: ['   ', ''], maxChars: 600 }), { text: '', mode: 'none', withheld: false });
});

test('markdown is flattened the way the chat renders it', () => {
  const summary = composeTurnSummary({ texts: ['**Feito**: `npm test` verde.'], maxChars: 600 });
  assert.equal(summary.text, '*Feito*: `npm test` verde.');
});

test('clipText keeps short text untouched and never returns a bare cut word', () => {
  assert.equal(clipText('curto', 100), 'curto');
  const clipped = clipText('uma frase com varias palavras seguidas', 20);
  assert.match(clipped, /…$/);
  assert.ok(clipped.length <= 20);
});
