/** A scope owns its Blob URLs and releases them when it is disposed. */
export function useObjectUrls() {
  const urls = new Set<string>()

  function create(blob: Blob): string {
    const url = URL.createObjectURL(blob)
    urls.add(url)
    return url
  }

  function clear(): void {
    for (const url of urls) URL.revokeObjectURL(url)
    urls.clear()
  }

  onScopeDispose(clear)

  return { create, clear }
}
