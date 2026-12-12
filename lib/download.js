// base64 → bytes.
function toBytes(content) {
  const binary = atob(content);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * Saves a file the API sent as base64 — `{ file_name, mime_type, content }`
 * (e.g. an Excel export) — through the browser's download.
 */
export function saveBase64File({ file_name, mime_type, content }) {
  const bytes = toBytes(content);
  const url = URL.createObjectURL(new Blob([bytes], { type: mime_type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = file_name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Hands a base64 file to the phone's share sheet (WhatsApp, Print, Save
 * to Files …) where the browser can share files, else saves it like
 * saveBase64File. Returns false only when the user closed the share sheet.
 */
export async function shareBase64File(file) {
  const bytes = toBytes(file.content);
  const shared = typeof File === "function" ? new File([bytes], file.file_name, { type: file.mime_type }) : null;
  if (shared && navigator.canShare?.({ files: [shared] })) {
    try {
      await navigator.share({ files: [shared], title: file.file_name });
      return true;
    } catch (error) {
      if (error?.name === "AbortError") return false;
    }
  }
  saveBase64File(file);
  return true;
}
