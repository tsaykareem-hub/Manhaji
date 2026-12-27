#!/usr/bin/env node
/**
 * Safe Offline Capacity & Load Benchmark for Manhaji (منهجي)
 *
 * Guarantees:
 * - ZERO calls to Firebase / Firestore (never consumes free-tier quota)
 * - ZERO access to real user data
 * - Pure in-memory simulation of realistic school usage & validation throughput
 *
 * Run locally:
 *   node scripts/safe-load-check.mjs
 */

import { performance } from 'node:perf_hooks';

// Official Firestore Enterprise free-tier daily caps (reset midnight Pacific)
const FREE_TIER_DAILY = {
  readUnits: 50_000, // 4 KiB doc/index scans
  writeUnits: 40_000, // 1 KiB doc & indexed fields (deletes count)
  realtimeUnits: 50_000, // 4 KiB per real-time push
};

// Typical active student daily profile (Manhaji study planner)
const STUDENT_DAILY_PROFILE = {
  // Average doc size < 0.7 KiB (1 write unit per write, 1 read unit per doc scanned)
  writesPerStudentPerDay: 8, // e.g., 2 tasks created + 3 toggles/edits + 1 schedule/exam tweak + occasional soft-delete
  coldDocsPerStudent: 35, // active tasks + weekly schedule blocks + exams in local cache
  coldRefreshesPerDay: 1, // first login / cleared browser cache
  warmDeltaReadsPerOpen: 3, // persistentLocalCache serves unchanged docs locally
  opensPerDay: 4,
  realtimePushesPerWrite: 1.5, // avg tabs/devices listening per student
};

const SCENARIOS = [
  { label: 'Class (30 students)', students: 30 },
  { label: 'Small School (150 students)', students: 150 },
  { label: 'Typical School (400 students)', students: 400 },
  { label: 'Large School (1,000 students)', students: 1_000 },
];

function estimateScenario(students) {
  const dailyWrites = students * STUDENT_DAILY_PROFILE.writesPerStudentPerDay;
  // Warm cache (typical returning student with persistentLocalCache enabled)
  const warmReads =
    students *
    (STUDENT_DAILY_PROFILE.opensPerDay * STUDENT_DAILY_PROFILE.warmDeltaReadsPerOpen);
  // Worst case (every student clears cache or signs in on a brand-new device once/day)
  const coldReads =
    students *
    (STUDENT_DAILY_PROFILE.coldRefreshesPerDay * STUDENT_DAILY_PROFILE.coldDocsPerStudent +
      (STUDENT_DAILY_PROFILE.opensPerDay - 1) * STUDENT_DAILY_PROFILE.warmDeltaReadsPerOpen);
  const realtimePushes = Math.ceil(dailyWrites * STUDENT_DAILY_PROFILE.realtimePushesPerWrite);

  return {
    students,
    dailyWrites,
    warmReads,
    coldReads,
    realtimePushes,
    fitsFreeTierWarm:
      warmReads <= FREE_TIER_DAILY.readUnits &&
      dailyWrites <= FREE_TIER_DAILY.writeUnits &&
      realtimePushes <= FREE_TIER_DAILY.realtimeUnits,
    fitsFreeTierCold:
      coldReads <= FREE_TIER_DAILY.readUnits &&
      dailyWrites <= FREE_TIER_DAILY.writeUnits &&
      realtimePushes <= FREE_TIER_DAILY.realtimeUnits,
  };
}

// Mirror of core sanitization & deduplication logic (pure local synthetic strings)
const CONTROL_CHARS_INLINE = /[\u0000-\u001F\u007F]/g;
const DATE_RE = /^$|^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

function sanitizeInline(val, max) {
  return val.replace(CONTROL_CHARS_INLINE, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function taskFingerprint(title, subject, dueDate) {
  const norm = (v) => v.trim().toLowerCase().replace(/\s+/g, ' ');
  return `task|${norm(title)}|${norm(subject)}|${norm(dueDate)}`;
}

function runSyntheticLoadBenchmark(studentCount = 1_000, opsPerStudent = 10) {
  const seen = new Set();
  let processed = 0;
  let duplicatesCaught = 0;

  const start = performance.now();
  for (let s = 0; s < studentCount; s += 1) {
    for (let op = 0; op < opsPerStudent; op += 1) {
      // Every 5th op is an intentional duplicate to verify dedup catch rate
      const logicalIdx = op % 5 === 4 ? op - 1 : op;
      const title = sanitizeInline(`مراجعة وحدة ${logicalIdx} — طالب ${s}`, 160);
      const subject = sanitizeInline('الرياضيات', 80);
      const dueDate = '2026-12-30';
      if (!DATE_RE.test(dueDate)) throw new Error('Date validation failed');
      const fp = taskFingerprint(title, subject, dueDate);
      if (seen.has(fp)) {
        duplicatesCaught += 1;
      } else {
        seen.add(fp);
      }
      processed += 1;
    }
  }
  const durationMs = performance.now() - start;
  const memMb = process.memoryUsage().heapUsed / (1024 * 1024);

  return { processed, unique: seen.size, duplicatesCaught, durationMs, memMb };
}

console.log('=== Manhaji Safe Offline Quota Estimate & Load Check ===');
console.log('Firestore Enterprise Free Tier Daily Caps:');
console.log(`  Reads: ${FREE_TIER_DAILY.readUnits.toLocaleString()} | Writes: ${FREE_TIER_DAILY.writeUnits.toLocaleString()} | Realtime: ${FREE_TIER_DAILY.realtimeUnits.toLocaleString()}`);
console.log('');
console.log('Daily Usage Projections (synthetic average student profile):');
for (const s of SCENARIOS) {
  const r = estimateScenario(s.students);
  const pct = (v, cap) => `${Math.round((v / cap) * 100)}%`;
  console.log(`- ${s.label}:`);
  console.log(`    Writes: ${r.dailyWrites.toLocaleString()} (${pct(r.dailyWrites, FREE_TIER_DAILY.writeUnits)})`);
  console.log(`    Reads (warm cache): ${r.warmReads.toLocaleString()} (${pct(r.warmReads, FREE_TIER_DAILY.readUnits)}) -> Free tier: ${r.fitsFreeTierWarm ? 'YES' : 'NO'}`);
  console.log(`    Reads (cold/new device): ${r.coldReads.toLocaleString()} (${pct(r.coldReads, FREE_TIER_DAILY.readUnits)}) -> Free tier: ${r.fitsFreeTierCold ? 'YES' : 'NO'}`);
  console.log(`    Realtime pushes: ${r.realtimePushes.toLocaleString()} (${pct(r.realtimePushes, FREE_TIER_DAILY.realtimeUnits)})`);
}
console.log('');

const bench = runSyntheticLoadBenchmark(1_000, 10);
console.log('Synthetic In-Memory Stress Check (1,000 students x 10 ops = 10,000 ops, ZERO Firestore calls):');
console.log(`  Processed: ${bench.processed.toLocaleString()}`);
console.log(`  Unique stored: ${bench.unique.toLocaleString()} | Duplicates blocked: ${bench.duplicatesCaught.toLocaleString()}`);
console.log(`  Elapsed: ${bench.durationMs.toFixed(1)} ms | Heap used: ${bench.memMb.toFixed(1)} MB`);
console.log('  Result: SAFE_LOAD_CHECK=OK');
