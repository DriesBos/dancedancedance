/** Saves a blob as a file through a temporary link. */
export function download(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Download name: <prefix>-yy-mm-dd-hh-mm in local time, so files made
 * minutes apart sort and don't clash.
 */
export function downloadName(prefix: string, extension: string) {
  const now = new Date();
  const two = (value: number) => String(value).padStart(2, '0');
  const stamp = [now.getFullYear() % 100, now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes()]
    .map(two)
    .join('-');
  return `${prefix}-${stamp}.${extension}`;
}
