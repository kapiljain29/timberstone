"use client";

// Grid of square image thumbnails (e.g. a site's measurement photos); a
// tap opens the photo in the full-screen viewer over the page
// (components/ImageViewer.js), where the others can be swiped through.
// images = [{ id, url, original_name }].
//
//   <ImageGallery images={site_photos} caption="Site photos" />
//
// `caption` / `description` label every photo in the viewer (default: the
// file name). To browse several galleries as one set (e.g. every photo of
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

export default function ImageGallery({ images, emptyLabel = "No images.", caption, description, onOpen }) {
  const own = useImageViewer();
  if (!images?.length) return <div className="wf-empty">{emptyLabel}</div>;

  const show = (index) => (onOpen ? onOpen(index) : own.open(toSlides(images, { title: caption, description }), index));

  return (
    <div className="wf-gallery">
      {images.map((img, i) => (
        <button key={img.id} type="button" onClick={() => show(i)} title={img.original_name} aria-label={`View ${img.original_name}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- uploaded file on the API server */}
          <img src={img.url} alt={img.original_name} loading="lazy" />
        </button>
      ))}
      {own.viewer}
    </div>
  );
}
