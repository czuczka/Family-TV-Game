/** `Blob.text()` / `arrayBuffer()` with a `FileReader` fallback for older browsers. */
function readWith<T>(read: (reader: FileReader) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as T);
    reader.onerror = () => reject(reader.error ?? new Error('File read failed'));
    read(reader);
  });
}

export function readBlobText(blob: Blob): Promise<string> {
  return typeof blob.text === 'function'
    ? blob.text()
    : readWith<string>((reader) => reader.readAsText(blob, 'utf-8'));
}

export function readBlobBytes(blob: Blob): Promise<ArrayBuffer> {
  return typeof blob.arrayBuffer === 'function'
    ? blob.arrayBuffer()
    : readWith<ArrayBuffer>((reader) => reader.readAsArrayBuffer(blob));
}
