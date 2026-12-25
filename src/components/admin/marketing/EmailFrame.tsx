// A rendered email in a sandboxed iframe (docs/email-marketing-ses 2.1–2.4). No scripts
// run in it; same-origin only lets the page read the content height. Links open in a new
// tab, so the admin can check them. With `fit`, the frame keeps the email's own width
// and is scaled down to the space it has.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface EmailFrameProps {
  html: string;
  /** The width the email is laid out at: 600 (desktop) or 375 (phone). */
  width: number;
  title?: string;
  /** Scale down to the container's width instead of scrolling sideways. */
  fit?: boolean;
  /** Cut the frame at this height (after scaling), e.g. for a thumbnail. */
  maxHeight?: number;
  className?: string;
}

export function EmailFrame({ html, width, title = "Email preview", fit, maxHeight, className }: EmailFrameProps) {
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [height, setHeight] = useState(400);
  const [boxWidth, setBoxWidth] = useState<number | null>(null);

  const measure = useCallback(() => {
    const doc = frameRef.current?.contentDocument;
    if (!doc?.documentElement) return;
    setHeight(Math.max(120, doc.documentElement.scrollHeight));
  }, []);

  // A new width reflows the email; measure again once it has.
  useEffect(() => {
    const id = window.requestAnimationFrame(measure);
    return () => window.cancelAnimationFrame(id);
  }, [width, html, measure]);

  useEffect(() => {
    if (!fit || !boxRef.current) return;
    const el = boxRef.current;
    const observer = new ResizeObserver(() => setBoxWidth(el.clientWidth));
    observer.observe(el);
    setBoxWidth(el.clientWidth);
    return () => observer.disconnect();
  }, [fit]);

  const scale = fit && boxWidth ? Math.min(1, boxWidth / width) : 1;
  const shownHeight = height * scale;

  return (
    <div
      ref={boxRef}
      className={cn("relative w-full overflow-hidden", !fit && "overflow-x-auto", className)}
      style={{ height: maxHeight ? Math.min(shownHeight, maxHeight) : shownHeight }}
    >
      <iframe
        ref={frameRef}
        title={title}
        srcDoc={html}
        sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        onLoad={measure}
        className="block border-0 bg-white"
        style={{
          width,
          height,
          transform: scale < 1 ? `scale(${scale})` : undefined,
          transformOrigin: "top left",
          margin: scale < 1 ? 0 : "0 auto",
        }}
      />
    </div>
  );
}
