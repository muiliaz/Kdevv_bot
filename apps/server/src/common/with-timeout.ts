/**
 * grammY's default HTTP client has no timeout of its own — a stalled connection
 * to Telegram (as opposed to a fast 4xx/5xx) would otherwise hang forever
 * instead of failing fast. Wrap any Telegram API call that must not be allowed
 * to block its caller indefinitely.
 */
export function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)),
  ]);
}
