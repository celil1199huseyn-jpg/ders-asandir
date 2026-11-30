import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const [subject, gradeArg, indexArg] = process.argv.slice(2);
const grade = Number(gradeArg);
const index = Number(indexArg);
if (!['Riyaziyyat', 'Fizika', 'Kimya'].includes(subject) || !Number.isInteger(grade) || !Number.isInteger(index) || grade < 1 || grade > 11 || index < 0) {
  throw new Error('Usage: node pipeline/mark-published.js <subject> <grade> <zero-based-index>');
}

const readJson = async (file, fallback) => {
  try { return JSON.parse(await readFile(file, 'utf8')); } catch (error) {
    if (error.code === 'ENOENT') return fallback;
    throw error;
  }
};

const curriculum = await readJson('pipeline/config/curriculum.json', null);
if (!curriculum?.[subject]) throw new Error(`Unknown curriculum subject: ${subject}`);
const stateFile = path.join('data', `published-progress-${subject}.json`);
const state = await readJson(stateFile, {});
const current = state[subject] || { grade: curriculum[subject].startGrade, index: 0 };

// A retried GitHub dispatch must not advance a second lesson.
if (grade < current.grade || (grade === current.grade && index < current.index)) {
  console.log(`[progress] already advanced through ${grade}:${index}; no change`);
  process.exit(0);
}
if (grade !== current.grade || index !== current.index) {
  throw new Error(`Out-of-order publication: expected ${current.grade}:${current.index}, received ${grade}:${index}`);
}

let topics = curriculum[subject].grades?.[String(grade)] || [];
if (!topics.length) topics = await readJson(path.join('data', `topics-${subject}-${grade}.json`), []);
if (!topics.length || index >= topics.length) throw new Error(`Cannot verify lesson ${subject} ${grade}:${index}: topic list is unavailable`);

const next = index + 1 < topics.length
  ? { grade, index: index + 1 }
  : grade < 11 ? { grade: grade + 1, index: 0 } : { grade, index: topics.length };
state[subject] = next;
await mkdir(path.dirname(stateFile), { recursive: true });
await writeFile(stateFile, `${JSON.stringify(state, null, 2)}\n`);
console.log(`[progress] published ${subject} ${grade}:${index}; next is ${next.grade}:${next.index}`);
