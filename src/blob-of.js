/**
 * The bytes behind an image's `src`, as a Blob. A data: URL is decoded here rather than fetched, because a page's
 * content security policy can refuse fetch() of data: URLs (connect-src) while it allows them as images.
 */
export async function blobOf(src) {
  if (!src.startsWith('data:')) return (await fetch(src)).blob();
  const comma = src.indexOf(','), head = src.slice(5, comma), body = src.slice(comma + 1);
  const type = head.split(';')[0] || 'text/plain';
  if (!/;base64$/i.test(head)) return new Blob([decodeURIComponent(body)], { type });
  const text = atob(body), bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return new Blob([bytes], { type });
}
