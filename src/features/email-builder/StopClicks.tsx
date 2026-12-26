// FitMyJob addition (docs/email-marketing-ses 2.8): React passes a click inside a portal
// (a menu, a dialog) up its component tree, so a dialog opened from inside a block would
// select that block, and the wrapper's preventDefault would undo a tick in a checkbox.
// Wrap such menus and dialogs in this: it stops the click at their edge. It adds no box.
import React, { type ReactNode } from 'react';

export default function StopClicks({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: 'contents' }} onClick={(ev) => ev.stopPropagation()}>
      {children}
    </div>
  );
}
