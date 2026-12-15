import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('legacy Hoid screen cannot call providers or trust client progress', async () => {
  const source = await readFile(new URL('../../screens/HoidScreen.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /api\.openai\.com|Authorization|apiKey|librosLeidos|setTimeout/);
  assert.match(source, /servicio autenticado/);
  assert.match(source, /UNAVAILABLE/);
});
