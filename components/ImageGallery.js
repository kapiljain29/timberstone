"use client";

// Grid of square image thumbnails (e.g. a site's measurement photos); a
// tap opens the photo in the full-screen viewer over the page
// (components/ImageViewer.js), where the others can be swiped through.
// images = [{ id, url, original_name }].
//
//   <ImageGallery images={site_photos} caption="Site photos" />
//
// `caption` / `description` label every photo in the viewer (default: the
// file name). Files that aren't images (e.g. a PDF checklist) show as file
// tiles that open in a new tab — pass `mime_type` when known. To browse several galleries as one set (e.g. every photo of
// a DSR), keep one useImageViewer() in the parent and pass `onOpen`.

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";

const ImageViewer = dynamic(() => import("./ImageViewer"), { ssr: false });

/**
 * Viewer slides for `images`: the photo, its caption (`title`, default the
 * file name), an optional `description`, and a download with its name.
 */
export function toSlides(images, { title, description } = {}) {
  return images.map((img) => ({
    src: img.url,
    alt: img.original_name,
    title: title || img.original_name,
    description,
    download: { url: img.url, filename: img.original_name },
  }));
}

/**
 * A viewer to open from anywhere: `open(slides, index)` shows it; render
 * `viewer` once in the component.
 */
export function useImageViewer() {
  const [state, setState] = useState(null);
  const open = useCallback((slides, index = 0) => setState({ slides, index }), []);
  const viewer = state ? <ImageViewer slides={state.slides} index={state.index} onClose={() => setState(null)} /> : null;
  return { open, viewer };
}

// An image (shown in the viewer), or another file such as a PDF (opened
// in a new tab) — by its mime type, else its name.
export function isImageFile(file) {
  if (file.mime_type) return file.mime_type.startsWith("image/");
  return !/\.pdf$/i.test(file.original_name || file.url || "");
}

export default function ImageGallery({ images, emptyLabel = "No images.", caption, description, onOpen }) {
  const own = useImageViewer();
  if (!images?.length) return <div className="wf-empty">{emptyLabel}</div>;

  // The viewer only takes the images; `onOpen` / indexes count images only.
  const photos = images.filter(isImageFile);
  const others = images.filter((f) => !isImageFile(f));
  const show = (index) => (onOpen ? onOpen(index) : own.open(toSlides(photos, { title: caption, description }), index));

  return (
    <div className="wf-gallery">
      {photos.map((img, i) => (
        <button key={img.id} type="button" onClick={() => show(i)} title={img.original_name} aria-label={`View ${img.original_name}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- uploaded file on the API server */}
          <img src={img.url} alt={img.original_name} loading="lazy" />
        </button>
      ))}
      {others.map((f) => (
        <a key={f.id} href={f.url} target="_blank" rel="noopener noreferrer" className="wf-gallery-file" title={f.original_name}>
          <span className="wf-gallery-file-ext">{(f.original_name || "").split(".").pop().toUpperCase() || "FILE"}</span>
          <span className="wf-gallery-file-name">{f.original_name}</span>
        </a>
      ))}
      {own.viewer}
    </div>
  );
}
