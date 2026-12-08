/**
 * Saves a file the API sent as base64 — `{ file_name, mime_type, content }`
 * (e.g. an Excel export) — through the browser's download.
 */
export function saveBase64File({ file_name, mime_type, content }) {
  const binary = atob(content);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: mime_type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = file_name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
