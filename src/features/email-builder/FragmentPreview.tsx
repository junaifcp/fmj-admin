// FitMyJob addition (docs/email-marketing-ses 2.8): a small picture of a section for the
// Sections menu, drawn with the email Reader at 600 px and scaled down to its box (a
// fixed width, or the width of its card). A picture without a URL shows the editor's
// placeholder, as it does on the canvas.
import React, { Component, type ReactNode, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { Box } from '@mui/material';
import { Reader, type TReaderDocument } from '@usewaypoint/email-builder';

import type { TEditorConfiguration } from './documents/editor/core';
import { IMAGE_PLACEHOLDER } from './documents/editor/imagePlaceholder';
import type { DocumentFragment } from './documents/editor/fragments';
import { useEditorBrand } from './EditorServices';

/** A preview that can't be drawn shows nothing rather than breaking the menu. */
class PreviewBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

type Props = {
  fragment: DocumentFragment;
  /** A fixed width in px; without one the preview fills its box's width. */
  width?: number;
  /** Height as a share of the width. */
  aspect?: number;
};

const FALLBACK_WIDTH = 200;

export default function FragmentPreview({ fragment, width, aspect = 0.56 }: Props) {
  const brand = useEditorBrand();
  const boxRef = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState(width ?? FALLBACK_WIDTH);
  useLayoutEffect(() => {
    if (width) return;
    const el = boxRef.current;
    if (!el) return;
    const update = () => setMeasured(el.clientWidth || FALLBACK_WIDTH);
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [width]);
  const shown = width ?? measured;
  const document = useMemo(() => {
    const blocks: TEditorConfiguration = {};
    for (const [id, block] of Object.entries(fragment.blocks)) {
      blocks[id] =
        block.type === 'Image' && !block.data.props?.url
          ? { ...block, data: { ...block.data, props: { ...block.data.props, url: IMAGE_PLACEHOLDER } } }
          : block;
    }
    return {
      ...blocks,
      root: {
        type: 'EmailLayout',
        data: {
          backdropColor: brand.colors.canvas,
          canvasColor: brand.colors.canvas,
          textColor: brand.colors.text,
          fontFamily: brand.fontFamily,
          childrenIds: [fragment.rootId],
        },
      },
    } as TReaderDocument;
  }, [fragment, brand]);

  return (
    <Box
      ref={boxRef}
      aria-hidden
      sx={{
        width: width ?? '100%',
        height: Math.round(shown * aspect),
        overflow: 'hidden',
        bgcolor: brand.colors.canvas,
        pointerEvents: 'none',
        flexShrink: 0,
      }}
    >
      <Box sx={{ width: 600, transform: `scale(${shown / 600})`, transformOrigin: 'top left', mt: '-8px' }}>
        <PreviewBoundary>
          <Reader document={document} rootBlockId="root" />
        </PreviewBoundary>
      </Box>
    </Box>
  );
}
