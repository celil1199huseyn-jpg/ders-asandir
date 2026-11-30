import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const script = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../pipeline/mark-published.js');

test('lesson progress advances only for the expected publication and duplicate calls are idempotent', async () => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'autopilot-progress-test-'));
  try {
    await mkdir(path.join(cwd, 'pipeline', 'config'), { recursive: true });
    await mkdir(path.join(cwd, 'data'), { recursive: true });
    await writeFile(path.join(cwd, 'pipeline', 'config', 'curriculum.json'), JSON.stringify({ Riyaziyyat: { startGrade: 5, grades: { '5': ['Mövzu A', 'Mövzu B'] } } }));
    const advance = () => spawnSync(process.execPath, [script, 'Riyaziyyat', '5', '0'], { cwd, encoding: 'utf8' });
    const first = advance();
    assert.equal(first.status, 0, first.stderr);
    assert.deepEqual(JSON.parse(await readFile(path.join(cwd, 'data', 'published-progress-Riyaziyyat.json'), 'utf8')),
      { Riyaziyyat: { grade: 5, index: 1 } });

    const duplicate = advance();
    assert.equal(duplicate.status, 0, duplicate.stderr);
    assert.match(duplicate.stdout, /already advanced/);
    assert.deepEqual(JSON.parse(await readFile(path.join(cwd, 'data', 'published-progress-Riyaziyyat.json'), 'utf8')),
      { Riyaziyyat: { grade: 5, index: 1 } });

    const skipped = spawnSync(process.execPath, [script, 'Riyaziyyat', '5', '2'], { cwd, encoding: 'utf8' });
    assert.notEqual(skipped.status, 0);
    assert.match(skipped.stderr, /Out-of-order publication/);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});
