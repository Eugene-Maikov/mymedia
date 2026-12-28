/** Bounded parallelism preserves the input index without spawning a task per file. */
export async function runQueue<T>(
  items: readonly T[],
  concurrency: number,
  run: (item: T, index: number) => Promise<void>,
  signal?: AbortSignal,
): Promise<void> {
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new RangeError('Concurrency must be a positive integer.')
  }

  let nextIndex = 0

  async function work() {
    while (!signal?.aborted && nextIndex < items.length) {
      const index = nextIndex++
      await run(items[index]!, index)
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, work))
}
