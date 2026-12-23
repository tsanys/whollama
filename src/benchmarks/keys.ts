const UNSAFE_RECORD_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

/** Reject keys that can mutate a plain object's prototype when assigned. */
export function isUnsafeRecordKey(key: string): boolean {
  return UNSAFE_RECORD_KEYS.has(key)
}
