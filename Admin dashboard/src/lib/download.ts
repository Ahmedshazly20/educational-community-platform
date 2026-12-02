import { AppError } from './errors';

/**
 * Single shared browser file download helper.
 * Validates that a non-empty Blob exists before creating an Object URL
 * so broken callers can never emit 0-byte or "undefined" files.
 */
export function downloadBlob(blob: Blob | null | undefined, filename: string): void {
  if (!(blob instanceof Blob) || blob.size <= 0) {
    throw new AppError('DOWNLOAD_FAILED');
  }
  const cleanName = filename.trim() || 'download.xlsx';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = cleanName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
