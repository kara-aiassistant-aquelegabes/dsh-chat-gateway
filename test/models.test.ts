import assert from 'node:assert/strict';
import test from 'node:test';
import { chooseModel, formatModel, isModelAllowed, parseModel, parseModelList, resolveModel } from '../dist/models.js';

test('a model id is provider and model, split on the first slash', () => {
  assert.deepEqual(parseModel('command-code-goat/deepseek/deepseek-v4.1-flash'), {
    provider: 'command-code-goat',
    model: 'deepseek/deepseek-v4.1-flash',
  });
  assert.equal(parseModel('sem-barra'), null);
  assert.equal(parseModel('/modelo'), null);
  assert.equal(parseModel('provedor/'), null);
  assert.equal(formatModel({ provider: 'a', model: 'b/c' }), 'a/b/c');
  assert.equal(formatModel(null), '');
});

test('the allow list drops blanks, comments and duplicates', () => {
  const list = parseModelList('a/m1\n\n# comentario\na/m1\nb/m2\nsem-barra\n');
  assert.deepEqual(list, ['a/m1', 'b/m2']);
});

test('an empty allow list allows everything', () => {
  assert.equal(isModelAllowed({ provider: 'a', model: 'm' }, []), true);
  assert.equal(isModelAllowed({ provider: 'a', model: 'm' }, ['a/m']), true);
  assert.equal(isModelAllowed({ provider: 'a', model: 'm' }, ['b/m']), false);
});

test('the override wins, then the configured default, then the host default', () => {
  const allowed = ['p/um', 'p/dois'];
  const override = { provider: 'p', model: 'dois' };
  const configured = { provider: 'p', model: 'um' };
  const hostDefault = { provider: 'h', model: 'host' };
  assert.equal(formatModel(resolveModel({ override, configured, allowed, hostDefault })), 'p/dois');
  assert.equal(formatModel(resolveModel({ configured, allowed, hostDefault })), 'p/um');
  assert.equal(formatModel(resolveModel({ hostDefault })), 'h/host');
  assert.equal(resolveModel({}), null);
});

test('a model outside the allow list is replaced by the first allowed one', () => {
  const outside = { provider: 'p', model: 'tres' };
  const selection = resolveModel({ override: outside, allowed: ['p/um', 'p/dois'], hostDefault: outside });
  assert.equal(formatModel(selection), 'p/um');
});

test('choosing a model accepts an index, a full id, a bare id and a reset', () => {
  const options = ['a/um', 'b/dois'];
  assert.deepEqual(chooseModel('1', options), { kind: 'set', selection: { provider: 'a', model: 'um' } });
  assert.deepEqual(chooseModel('b/dois', options), { kind: 'set', selection: { provider: 'b', model: 'dois' } });
  assert.deepEqual(chooseModel('dois', options), { kind: 'set', selection: { provider: 'b', model: 'dois' } });
  assert.equal(chooseModel('default', options), null);
  assert.equal(chooseModel('', options), null);
});

test('choosing a model refuses what it cannot resolve', () => {
  const options = ['a/um', 'a/dois'];
  assert.equal(chooseModel('9', options)?.kind, 'error');
  assert.equal(chooseModel('0', options)?.kind, 'error');
  assert.equal(chooseModel('c/tres', options)?.kind, 'error');
  assert.equal(chooseModel('inexistente', options)?.kind, 'error');
});
