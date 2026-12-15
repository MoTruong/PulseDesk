import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  applyActivityTick,
  DEFAULT_SETTINGS,
  getLocalDateKey,
  listNoteSummaries,
  readJsonFile,
  readNote,
  removeNote,
  resolveSafeNotePath,
  sanitizeSettings,
  writeJsonAtomic,
  writeNote,
} from '../../electron/storage.cjs';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('resolveSafeNotePath rejects path traversal & invalid dates and accepts valid daily/titled IDs', () => {
  const notesDir = '/tmp/pulsedesk-test-notes';

  assert.equal(resolveSafeNotePath(notesDir, '../secret'), null);
  assert.equal(resolveSafeNotePath(notesDir, '2026-12-15/../../etc/passwd'), null);
  assert.equal(resolveSafeNotePath(notesDir, '2026-12-15_../evil'), null);
  assert.equal(resolveSafeNotePath(notesDir, '2026-02-30'), null);
  assert.equal(resolveSafeNotePath(notesDir, '2026-13-01_note'), null);
  assert.equal(resolveSafeNotePath(notesDir, 'not-a-date'), null);

  assert.equal(
    resolveSafeNotePath(notesDir, '2026-12-15'),
    path.resolve(notesDir, '2026-12-15.txt')
  );
  assert.equal(
    resolveSafeNotePath(notesDir, '2026-12-15_ke-hoach-tuan'),
    path.resolve(notesDir, '2026-12-15_ke-hoach-tuan.txt')
  );
});

test('writeNote, readNote, listNoteSummaries, removeNote work end-to-end and recreate a deleted notesDir', () => {
  const tmpDir = makeTempDir('pulsedesk-notes-');
  const notesDir = path.join(tmpDir, 'notes');

  try {
    // Reading non-existent note returns empty non-existing document
    const missing = readNote(notesDir, '2026-12-15');
    assert.equal(missing.exists, false);
    assert.equal(missing.content, '');
    assert.equal(missing.updatedAt, null);

    // Delete notesDir (if present) and verify writeNote recreates it
    fs.rmSync(notesDir, { recursive: true, force: true });
    assert.equal(fs.existsSync(notesDir), false);

    const saved1 = writeNote(notesDir, '2026-12-15', 'Hello PulseDesk');
    assert.equal(fs.existsSync(notesDir), true);
    assert.equal(saved1.note.exists, true);
    assert.equal(saved1.note.content, 'Hello PulseDesk');
    assert.equal(saved1.notes.length, 1);

    const saved2 = writeNote(notesDir, '2026-12-14_standup', 'Morning sync notes');
    assert.equal(saved2.notes.length, 2);

    const readBack = readNote(notesDir, '2026-12-15');
    assert.equal(readBack.exists, true);
    assert.equal(readBack.content, 'Hello PulseDesk');
    assert.equal(readBack.filename, '2026-12-15.txt');

    const summaries = listNoteSummaries(notesDir);
    assert.deepEqual(
      summaries.map((s) => s.id),
      ['2026-12-15', '2026-12-14_standup']
    );

    const removed = removeNote(notesDir, '2026-12-15');
    assert.equal(removed.deleted, true);
    assert.deepEqual(
      removed.notes.map((s) => s.id),
      ['2026-12-14_standup']
    );
    assert.equal(readNote(notesDir, '2026-12-15').exists, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('readJsonFile backs up corrupted JSON to *.corrupt-*.bak and returns fallback', () => {
  const tmpDir = makeTempDir('pulsedesk-corrupt-');
  const filePath = path.join(tmpDir, 'activity-log.json');
  const origError = console.error;

  try {
    fs.writeFileSync(filePath, '{ invalid json !!!', 'utf-8');
    console.error = () => {};

    const fallback = { recovered: true };
    const result = readJsonFile(filePath, fallback);
    assert.deepEqual(result, fallback);

    const files = fs.readdirSync(tmpDir);
    const backups = files.filter((f) => /^activity-log\.json\.corrupt-\d+\.bak$/.test(f));
    assert.equal(backups.length, 1);
    assert.equal(fs.readFileSync(path.join(tmpDir, backups[0]), 'utf-8'), '{ invalid json !!!');
  } finally {
    console.error = origError;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('writeJsonAtomic writes compact single-line JSON and parses back identically', () => {
  const tmpDir = makeTempDir('pulsedesk-atomic-');
  const nestedPath = path.join(tmpDir, 'nested', 'dir', 'data.json');

  try {
    const payload = {
      '2026-12-15': {
        activeSeconds: 123,
        hourlyActive: [1, 2, 3],
      },
      flag: true,
    };

    writeJsonAtomic(nestedPath, payload);
    const raw = fs.readFileSync(nestedPath, 'utf-8');
    assert.equal(raw.includes('\n  '), false);
    assert.equal(raw.includes('\n'), false);
    assert.deepEqual(JSON.parse(raw), payload);
    assert.equal(fs.existsSync(`${nestedPath}.tmp`), false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('applyActivityTick survives missing/corrupt hourlyActive, clamps deltas, and uses local date fallback', () => {
  const localNow = new Date(2026, 11, 15, 23, 30, 0); // 2026-12-15 local time
  const expectedDate = getLocalDateKey(localNow);
  assert.equal(expectedDate, '2026-12-15');

  const initialMap = {
    [expectedDate]: {
      date: expectedDate,
      activeSeconds: 100,
      idleSeconds: 20,
      keystrokes: 10,
      mouseClicks: 5,
      mouseMoves: 50,
      hourlyActive: 'corrupt' as unknown as number[],
      lastUpdated: '2026-12-15T00:00:00.000Z',
    },
  };

  const { activityMap: nextMap, day } = applyActivityTick(
    initialMap,
    {
      date: 'invalid-date',
      hour: 99, // clamps to 23
      activeSecondsDelta: 500, // clamps to 120
      idleSecondsDelta: -10, // clamps to 0
      keystrokesDelta: 99999, // clamps to 5000
      mouseClicksDelta: 99999, // clamps to 2000
      mouseMovesDelta: 99999, // clamps to 10000
    },
    localNow
  );

  assert.equal(day.date, expectedDate);
  assert.equal(day.activeSeconds, 220);
  assert.equal(day.idleSeconds, 20);
  assert.equal(day.keystrokes, 5010);
  assert.equal(day.mouseClicks, 2005);
  assert.equal(day.mouseMoves, 10050);
  assert.equal(Array.isArray(day.hourlyActive), true);
  assert.equal(day.hourlyActive.length, 24);
  assert.equal(day.hourlyActive[23], 120);
  assert.equal(nextMap[expectedDate], day);

  // Also works when entry has missing hourlyActive on a brand new date
  const { day: freshDay } = applyActivityTick(
    {},
    { date: '2026-12-14', hour: -5, activeSecondsDelta: 30, idleSecondsDelta: 15 },
    localNow
  );
  assert.equal(freshDay.date, '2026-12-14');
  assert.equal(freshDay.hourlyActive.length, 24);
  assert.equal(freshDay.hourlyActive[0], 30);
  assert.equal(freshDay.activeSeconds, 30);
  assert.equal(freshDay.idleSeconds, 15);
});

test('sanitizeSettings clamps out-of-range numbers, rejects invalid language, and strips unknown keys', () => {
  const sanitized = sanitizeSettings(
    {
      language: 'fr',
      idleThresholdSeconds: 2,
      dailyGoalMinutes: 5000,
      launchAtStartup: 'yes',
      minimizeToTray: false,
      extraInjectedKey: 'should-be-stripped',
      __proto__: { polluted: true },
    } as Record<string, unknown>,
    DEFAULT_SETTINGS
  );

  assert.deepEqual(sanitized, {
    language: 'vi',
    idleThresholdSeconds: 10,
    dailyGoalMinutes: 960,
    launchAtStartup: true,
    minimizeToTray: false,
    pauseOnScreenLock: true,
    trackWindowFocus: true,
  });
  assert.equal('extraInjectedKey' in sanitized, false);

  const upperClamped = sanitizeSettings(
    {
      language: 'en',
      idleThresholdSeconds: 99999,
      dailyGoalMinutes: 1,
      pauseOnScreenLock: false,
      trackWindowFocus: false,
    },
    DEFAULT_SETTINGS
  );
  assert.equal(upperClamped.language, 'en');
  assert.equal(upperClamped.idleThresholdSeconds, 3600);
  assert.equal(upperClamped.dailyGoalMinutes, 30);
  assert.equal(upperClamped.pauseOnScreenLock, false);
  assert.equal(upperClamped.trackWindowFocus, false);
});
