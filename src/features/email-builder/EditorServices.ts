// FitMyJob addition (docs/email-marketing-ses 2.1, 2.6): what the page gives the copied
// editor, passed down by <EmailBuilderEditor> instead of module globals.
import { createContext, useContext } from 'react';

import type { CustomVariable } from '@/components/admin/marketing/mergeTags';

export type EditorServices = {
  /** Uploads an email image and resolves to its public (CDN) URL. */
  onUploadImage?: (file: File) => Promise<string>;
  /** The template's custom variables so far (subject, preheader and design), for the merge-tag menu. */
  customVariables?: CustomVariable[];
  /** Offer "Custom variable…" in the merge-tag menu. */
  allowCustomVariables?: boolean;
};

const EditorServicesContext = createContext<EditorServices>({});

export const EditorServicesProvider = EditorServicesContext.Provider;

export function useEditorServices(): EditorServices {
  return useContext(EditorServicesContext);
}
