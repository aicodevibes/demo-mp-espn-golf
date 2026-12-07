export const DEFAULT_MAX_SNAPSHOT_ENTRIES = 250;
export const DEFAULT_MAX_CORE_EVENT_ENTRIES = 100;

export interface StoredSnapshot<T = unknown> {
  data: T;
  timestamp: number;
  isLive?: boolean;
  freshUntil?: number;
  cacheControl?: string;
}

export interface SnapshotResult<T = unknown> {
  data: T;
  timestamp: number;
  ageSeconds: number;
  isLive?: boolean;
  cacheControl?: string;
}

let maxSnapshotEntries = DEFAULT_MAX_SNAPSHOT_ENTRIES;
const memorySnapshots = new Map<string, StoredSnapshot>();
const inFlightRequests = new Map<string, Promise<unknown>>();
const inFlightForceRequests = new Map<string, Promise<unknown>>();
const coreEventSnapshots = new Map<string, StoredSnapshot>();
const inFlightCoreEventRequests = new Map<string, Promise<unknown>>();

function setBoundedLruEntry<T>(
  store: Map<string, StoredSnapshot>,
  key: string,
  data: T,
  maxSize: number,
  options?: { isLive?: boolean; freshTtlMs?: number; cacheControl?: string }
): void {
  if (store.has(key)) {
    store.delete(key);
  }

  const now = Date.now();
  const entry: StoredSnapshot<T> = {
    data,
    timestamp: now,
  };
  if (options?.isLive !== undefined) {
    entry.isLive = options.isLive;
  }
  if (options?.freshTtlMs !== undefined && options.freshTtlMs > 0) {
    entry.freshUntil = now + options.freshTtlMs;
  }
  if (options?.cacheControl !== undefined) {
    entry.cacheControl = options.cacheControl;
  }

  store.set(key, entry);

  while (store.size > maxSize) {
    const oldestKey = store.keys().next().value;
    if (oldestKey === undefined) break;
    store.delete(oldestKey);
  }
}

function readLruEntry<T>(
  store: Map<string, StoredSnapshot>,
  key: string,
  options: {
    maxAgeMs?: number | ((data: T, isLive?: boolean) => number);
    evictOnExpire: boolean;
    strictLessThan?: boolean;
  }
): SnapshotResult<T> | undefined {
  const entry = store.get(key) as StoredSnapshot<T> | undefined;
  if (!entry) return undefined;

  const ageMs = Math.max(0, Date.now() - entry.timestamp);
  const resolvedMaxAgeMs =
    typeof options.maxAgeMs === 'function'
      ? options.maxAgeMs(entry.data, entry.isLive)
      : options.maxAgeMs;

  if (resolvedMaxAgeMs !== undefined) {
    const isExpired = options.strictLessThan ? ageMs >= resolvedMaxAgeMs : ageMs > resolvedMaxAgeMs;
    if (isExpired) {
      if (options.evictOnExpire) {
        store.delete(key);
      }
      return undefined;
    }
  }

  // Refresh LRU recency
  store.delete(key);
  store.set(key, entry);

  const result: SnapshotResult<T> = {
    data: entry.data,
    timestamp: entry.timestamp,
    ageSeconds: Math.floor(ageMs / 1000),
  };
  if (entry.isLive !== undefined) {
    result.isLive = entry.isLive;
  }
  if (entry.cacheControl !== undefined) {
    result.cacheControl = entry.cacheControl;
  }
  return result;
}

/**
 * Configure the maximum number of entries retained in the bounded LRU snapshot cache.
 * Primarily intended for deterministic testing of eviction behavior.
 */
export function setMemorySnapshotMaxEntries(maxEntries: number): void {
  maxSnapshotEntries = Math.max(1, Math.floor(maxEntries));
  while (memorySnapshots.size > maxSnapshotEntries) {
    const oldestKey = memorySnapshots.keys().next().value;
    if (oldestKey === undefined) break;
    memorySnapshots.delete(oldestKey);
  }
}

/**
 * Store a snapshot in the bounded LRU cache, refreshing its recency and evicting
 * the least-recently-used entry if the capacity limit is exceeded.
 */
export function setMemorySnapshot<T>(
  key: string,
  data: T,
  options?: { isLive?: boolean; freshTtlMs?: number; cacheControl?: string }
): void {
  setBoundedLruEntry(memorySnapshots, key, data, maxSnapshotEntries, options);
}

/**
 * Retrieve a snapshot only if its bounded fresh-TTL window has not expired.
 * Expired entries are NOT evicted so they remain available for stale-while-error fallback.
 */
export function getFreshMemorySnapshot<T>(key: string): SnapshotResult<T> | undefined {
  const entry = memorySnapshots.get(key) as StoredSnapshot<T> | undefined;
  if (!entry || entry.freshUntil === undefined) return undefined;

  const now = Date.now();
  if (now >= entry.freshUntil) return undefined;

  memorySnapshots.delete(key);
  memorySnapshots.set(key, entry);

  const result: SnapshotResult<T> = {
    data: entry.data,
    timestamp: entry.timestamp,
    ageSeconds: Math.floor(Math.max(0, now - entry.timestamp) / 1000),
  };
  if (entry.isLive !== undefined) {
    result.isLive = entry.isLive;
  }
  if (entry.cacheControl !== undefined) {
    result.cacheControl = entry.cacheControl;
  }
  return result;
}

/**
 * Retrieve a snapshot from the LRU cache. Returns undefined when missing or older
 * than maxAgeMs (evicting expired entries). Refreshes LRU recency on hit.
 */
export function getMemorySnapshot<T>(
  key: string,
  maxAgeMs?: number | ((data: T, isLive?: boolean) => number)
): SnapshotResult<T> | undefined {
  return readLruEntry(memorySnapshots, key, {
    maxAgeMs,
    evictOnExpire: true,
    strictLessThan: false,
  });
}

/**
 * Retrieve a snapshot only if strictly younger than maxAgeMs, without evicting older entries.
 * Used for force=true cooldown checks while preserving snapshots for stale-while-error fallback.
 */
export function getRecentMemorySnapshot<T>(
  key: string,
  maxAgeMs: number
): SnapshotResult<T> | undefined {
  return readLruEntry(memorySnapshots, key, {
    maxAgeMs,
    evictOnExpire: false,
    strictLessThan: true,
  });
}

export function getInFlightRequest<T>(key: string): Promise<T> | undefined {
  return inFlightRequests.get(key) as Promise<T> | undefined;
}

export function setInFlightRequest<T>(key: string, promise: Promise<T>): void {
  inFlightRequests.set(key, promise);
}

export function deleteInFlightRequest(key: string): void {
  inFlightRequests.delete(key);
}

export function getInFlightForceRequest<T>(key: string): Promise<T> | undefined {
  return inFlightForceRequests.get(key) as Promise<T> | undefined;
}

export function setInFlightForceRequest<T>(key: string, promise: Promise<T>): void {
  inFlightForceRequests.set(key, promise);
}

export function deleteInFlightForceRequest(key: string): void {
  inFlightForceRequests.delete(key);
}

export function getCoreEventSnapshot<T>(eventId: string, maxAgeMs: number): T | undefined {
  return readLruEntry<T>(coreEventSnapshots, eventId, {
    maxAgeMs,
    evictOnExpire: true,
    strictLessThan: false,
  })?.data;
}

export function setCoreEventSnapshot<T>(eventId: string, data: T): void {
  setBoundedLruEntry(coreEventSnapshots, eventId, data, DEFAULT_MAX_CORE_EVENT_ENTRIES);
}

export function getInFlightCoreEventRequest<T>(eventId: string): Promise<T | undefined> | undefined {
  return inFlightCoreEventRequests.get(eventId) as Promise<T | undefined> | undefined;
}

export function setInFlightCoreEventRequest<T>(
  eventId: string,
  promise: Promise<T | undefined>
): void {
  inFlightCoreEventRequests.set(eventId, promise);
}

export function deleteInFlightCoreEventRequest(eventId: string): void {
  inFlightCoreEventRequests.delete(eventId);
}

/**
 * Peek at a cached snapshot's known live state without mutating LRU recency.
 */
export function peekMemorySnapshotLiveState(key: string): boolean | undefined {
  return memorySnapshots.get(key)?.isLive;
}

/**
 * Clear all cached snapshots, in-flight requests, core-event caches, and reset capacity limits.
 */
export function clearMemorySnapshots(): void {
  memorySnapshots.clear();
  inFlightRequests.clear();
  inFlightForceRequests.clear();
  coreEventSnapshots.clear();
  inFlightCoreEventRequests.clear();
  maxSnapshotEntries = DEFAULT_MAX_SNAPSHOT_ENTRIES;
}
