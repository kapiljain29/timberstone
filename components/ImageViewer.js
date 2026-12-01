"use client";

// Full-screen photo viewer (yet-another-react-lightbox) over the page —
// never a new tab: prev / next (buttons, ← →, swipe), counter, caption,
// zoom (scroll, double-click / double-tap, pinch), download and a
// thumbnail strip; Esc, ✕ or a click on the backdrop closes it. Loaded
// on demand by ImageGallery / useImageViewer, so the library and its CSS
// are only fetched when a photo is opened.
//
//   <ImageViewer slides={toSlides(images)} index={2} onClose={…} />

import Lightbox from "yet-another-react-lightbox";
import Captions from "yet-another-react-lightbox/plugins/captions";
import Counter from "yet-another-react-lightbox/plugins/counter";
import Download from "yet-another-react-lightbox/plugins/download";
import Thumbnails from "yet-another-react-lightbox/plugins/thumbnails";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";
import "yet-another-react-lightbox/plugins/captions.css";
import "yet-another-react-lightbox/plugins/counter.css";
import "yet-another-react-lightbox/plugins/thumbnails.css";

const PLUGINS = [Captions, Counter, Download, Thumbnails, Zoom];
// One photo: no prev / next, counter or thumbnail strip.
const SINGLE_PLUGINS = [Captions, Download, Zoom];
const HIDE_NAV = { buttonPrev: () => null, buttonNext: () => null };

export default function ImageViewer({ slides, index, onClose }) {
  const single = slides.length <= 1;
  return (
    <Lightbox
      open
      index={index}
      close={onClose}
      slides={slides}
      plugins={single ? SINGLE_PLUGINS : PLUGINS}
      render={single ? HIDE_NAV : undefined}
      carousel={{ finite: true }}
      controller={{ closeOnBackdropClick: true }}
      zoom={{ maxZoomPixelRatio: 3, scrollToZoom: true }}
      captions={{ descriptionTextAlign: "start", descriptionMaxLines: 4 }}
      thumbnails={{ width: 72, height: 54, border: 2, borderRadius: 6, gap: 8, vignette: false }}
    />
  );
}
