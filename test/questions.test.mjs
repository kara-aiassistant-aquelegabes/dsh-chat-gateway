import assert from 'node:assert/strict';
import test from 'node:test';
import { describeAnswer, parseAnswer, refusesGroup, renderQuestion } from '../src/questions.js';

const OPTIONS = [{ label: 'Publicar agora' }, { label: 'Esperar o teste', description: 'roda a suite antes' }];

test('renderQuestion names the session and numbers the options', () => {
  const text = renderQuestion({
    question: 'Publico o release?',
    detail: 'O pin do perfil muda junto.',
    options: OPTIONS,
    session: 'tarefa longa',
    locale: 'pt-BR',
  });
  assert.match(text, /Decisão esperando em tarefa longa/);
  assert.match(text, /Publico o release\?/);
  assert.match(text, /O pin do perfil muda junto\./);
  assert.match(text, /1\. Publicar agora/);
  assert.match(text, /2\. Esperar o teste \(roda a suite antes\)/);
  assert.match(text, /Responda com o número/);
});

test('renderQuestion without options asks for a written answer', () => {
  const text = renderQuestion({ question: 'Qual o nome?', session: 'x', locale: 'pt-BR' });
  assert.match(text, /Qual o nome\?/);
  assert.match(text, /escreva a resposta/);
  assert.doesNotMatch(text, /1\./);
});

test('renderQuestion adds the multi-select sentence only when several are allowed', () => {
  const single = renderQuestion({ question: 'q', options: OPTIONS, locale: 'pt-BR' });
  const multi = renderQuestion({ question: 'q', options: OPTIONS, multiSelect: true, locale: 'pt-BR' });
  assert.doesNotMatch(single, /mais de uma/);
  assert.match(multi, /mais de uma/);
});

test('the question text follows the channel locale', () => {
  const en = renderQuestion({ question: 'q', options: OPTIONS, locale: 'en' });
  assert.match(en, /Decision waiting/);
  assert.match(en, /Answer with the number/);
  const es = renderQuestion({ question: 'q', options: OPTIONS, locale: 'es' });
  assert.match(es, /Decisión esperando/);
});

test('parseAnswer reads a number, a list of numbers and the label itself', () => {
  assert.deepEqual(parseAnswer({ text: '2', options: OPTIONS }), { selected: ['Esperar o teste'], custom: '' });
  assert.deepEqual(parseAnswer({ text: '1', options: OPTIONS }), { selected: ['Publicar agora'], custom: '' });
  assert.deepEqual(parseAnswer({ text: 'esperar o teste', options: OPTIONS }), { selected: ['Esperar o teste'], custom: '' });
  assert.deepEqual(parseAnswer({ text: '(1)', options: OPTIONS }), { selected: ['Publicar agora'], custom: '' });
  assert.deepEqual(parseAnswer({ text: '1,2', options: OPTIONS, multiSelect: true }), {
    selected: ['Publicar agora', 'Esperar o teste'],
    custom: '',
  });
});

test('parseAnswer takes anything else as free text', () => {
  assert.deepEqual(parseAnswer({ text: 'vou pensar', options: OPTIONS }), { selected: [], custom: 'vou pensar' });
  assert.deepEqual(parseAnswer({ text: 'amarelo', options: [] }), { selected: [], custom: 'amarelo' });
});

test('parseAnswer refuses a list when only one option may be picked', () => {
  const parsed = parseAnswer({ text: '1, 2', options: OPTIONS, locale: 'pt-BR' });
  assert.match(parsed.error, /uma opção só/);
});

test('parseAnswer does not guess when a selection is mixed with words', () => {
  const parsed = parseAnswer({ text: '1, mas espera o teste', options: OPTIONS, locale: 'pt-BR' });
  assert.match(parsed.error, /uma opção só/);
});

test('parseAnswer refuses an empty message', () => {
  assert.match(parseAnswer({ text: '   ', options: OPTIONS }).error, /empty/);
});

test('describeAnswer shows the selection, or the typed answer', () => {
  assert.equal(describeAnswer({ selected: ['A', 'B'], custom: '' }), 'A, B');
  assert.equal(describeAnswer({ selected: [], custom: ' talvez ' }), 'talvez');
});

test('refusesGroup sees a rotated group id and accepts a direct chat', () => {
  assert.equal(refusesGroup('chat:whatsapp:120363000000000000:group'), true);
  assert.equal(refusesGroup('chat:whatsapp:120363000000000000:group-1x2y'), true);
  assert.equal(refusesGroup('chat:whatsapp:5511999999999:5511999999999'), false);
  assert.equal(refusesGroup('4f4d6b1a-1c2d-4e5f-8a9b-0c1d2e3f4a5b'), false);
});
