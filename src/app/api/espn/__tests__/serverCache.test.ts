import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  clearMemorySnapshots,
  getMemorySnapshot,
  getFreshMemorySnapshot,
  getRecentMemorySnapshot,
  setMemorySnapshot,
  setMemorySnapshotMaxEntries,
  DEFAULT_MAX_SNAPSHOT_ENTRIES,
} from '../serverCache';

describe('serverCache bounded LRU & staleness cap', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-04-10T12:00:00Z'));
    clearMemorySnapshots();
  });

  afterEach(() => {
    clearMemorySnapshots();
    vi.useRealTimers();
  });

  it('defaults max entries to 250 and returns { data, timestamp, ageSeconds }', () => {
    expect(DEFAULT_MAX_SNAPSHOT_ENTRIES).toBe(250);

    setMemorySnapshot('k1', { hello: 'world' });
    vi.advanceTimersByTime(65_000);

    const snap = getMemorySnapshot<{ hello: string }>('k1');
    expect(snap).toEqual({
      data: { hello: 'world' },
      timestamp: new Date('2026-04-10T12:00:00Z').getTime(),
      ageSeconds: 65,
    });
  });

  it('evicts the least-recently-used entry when capacity is exceeded and refreshes recency on get/set', () => {
    setMemorySnapshotMaxEntries(3);

    setMemorySnapshot('a', 1);
    setMemorySnapshot('b', 2);
    setMemorySnapshot('c', 3);

    // Touch 'a' via get so 'b' becomes the least recently used
    expect(getMemorySnapshot<number>('a')?.data).toBe(1);

    // Insert 'd' -> should evict 'b'
    setMemorySnapshot('d', 4);
    expect(getMemorySnapshot<number>('b')).toBeUndefined();
    expect(getMemorySnapshot<number>('a')?.data).toBe(1);
    expect(getMemorySnapshot<number>('c')?.data).toBe(3);
    expect(getMemorySnapshot<number>('d')?.data).toBe(4);

    // Update 'c' via set so 'a' becomes least recently used, then insert 'e' -> evicts 'a'
    setMemorySnapshot('c', 30);
    setMemorySnapshot('e', 5);
    expect(getMemorySnapshot<number>('a')).toBeUndefined();
    expect(getMemorySnapshot<number>('c')?.data).toBe(30);
  });

  it('evicts entries beyond default 250-entry limit', () => {
    for (let i = 0; i < 251; i++) {
      setMemorySnapshot(`key-${i}`, i);
    }
    expect(getMemorySnapshot<number>('key-0')).toBeUndefined();
    expect(getMemorySnapshot<number>('key-1')?.data).toBe(1);
    expect(getMemorySnapshot<number>('key-250')?.data).toBe(250);
  });

  it('returns undefined when snapshot is older than maxAgeMs', () => {
    setMemorySnapshot('stale-key', { score: -5 });
    vi.advanceTimersByTime(30 * 60 * 1000 + 1000); // 30m + 1s

    expect(getMemorySnapshot('stale-key', 30 * 60 * 1000)).toBeUndefined();
    // Subsequent lookup without maxAgeMs should also find it evicted
    expect(getMemorySnapshot('stale-key')).toBeUndefined();
  });

  it('getRecentMemorySnapshot returns undefined at >= maxAgeMs without evicting the cached snapshot', () => {
    setMemorySnapshot('recent-key', { score: -3 }, { isLive: true });
    vi.advanceTimersByTime(10_000);

    expect(getRecentMemorySnapshot('recent-key', 10_000)).toBeUndefined();
    // Snapshot remains available for stale fallback
    expect(getMemorySnapshot('recent-key', 30 * 60 * 1000)).toEqual({
      data: { score: -3 },
      timestamp: new Date('2026-04-10T12:00:00Z').getTime(),
      ageSeconds: 10,
      isLive: true,
    });
  });

  it('getFreshMemorySnapshot returns entry before freshTtlMs expires, expires cleanly while preserving stale fallback, and ignores entries without freshTtlMs', () => {
    setMemorySnapshot('no-fresh-ttl', { score: 0 });
    expect(getFreshMemorySnapshot('no-fresh-ttl')).toBeUndefined();

    setMemorySnapshot('fresh-key', { score: -4 }, {
      isLive: true,
      freshTtlMs: 15_000,
      cacheControl: 'public, s-maxage=15, stale-while-revalidate=30',
    });

    vi.advanceTimersByTime(14_999);
    const freshHit = getFreshMemorySnapshot<{ score: number }>('fresh-key');
    expect(freshHit?.data).toEqual({ score: -4 });
    expect(freshHit?.cacheControl).toBe('public, s-maxage=15, stale-while-revalidate=30');

    vi.advanceTimersByTime(1); // 15_000ms total -> fresh TTL expired
    expect(getFreshMemorySnapshot('fresh-key')).toBeUndefined();

    // Retained for stale-while-error fallback within maxAgeMs
    expect(getMemorySnapshot<{ score: number }>('fresh-key', 30 * 60 * 1000)?.data).toEqual({
      score: -4,
    });
  });
});
