// FitMyJob addition (docs/email-marketing-ses 2.1, 2.6): inserts a merge tag at the
// cursor of an inspector field. Text and Heading offer the name and email tags; the
// Button's URL field offers {{unsubscribeUrl}} (locked 27). Below them: the template's
// custom variables so far and "Custom variable…" (locked 47), from the page through
// EditorServices. A custom variable that is a whole button link must hold a web address.
import React, { useRef, useState } from 'react';

import { DataObjectOutlined } from '@mui/icons-material';
import { Button, Divider, ListItemText, ListSubheader, Menu, MenuItem } from '@mui/material';

import { CustomVariableDialog } from '@/components/admin/marketing/CustomVariableDialog';
import {
  CONTENT_MERGE_TAGS,
  CUSTOM_VARIABLE_HELP,
  customTagText,
  type MergeTagOption,
} from '@/components/admin/marketing/mergeTags';

import { useEditorServices } from './EditorServices';

type Props = {
  onInsert: (tag: string) => void;
  tags?: MergeTagOption[];
  label?: string;
  /** A link field: the custom-variable form asks for a whole web address. */
  forLink?: boolean;
};

export default function MergeTagMenu({ onInsert, tags = CONTENT_MERGE_TAGS, label = 'Insert merge tag', forLink }: Props) {
  const { customVariables = [], allowCustomVariables } = useEditorServices();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  // The form opens once the menu has gone, so the two never trap focus together.
  const openCustomRef = useRef(false);
  const hasCustom = customVariables.length > 0 || !!allowCustomVariables;

  return (
    <>
      <Button
        size="small"
        variant="text"
        startIcon={<DataObjectOutlined fontSize="small" />}
        onMouseDown={(ev) => ev.preventDefault()}
        onClick={(ev) => setAnchorEl(ev.currentTarget)}
        aria-haspopup="menu"
      >
        {label}
      </Button>
      <Menu
        anchorEl={anchorEl}
        open={anchorEl !== null}
        onClose={() => setAnchorEl(null)}
        TransitionProps={{
          onExited: () => {
            if (openCustomRef.current) {
              openCustomRef.current = false;
              setCustomOpen(true);
            }
          },
        }}
        MenuListProps={{ sx: { maxWidth: 320 } }}
      >
        {tags.map((t) => (
          <MenuItem
            key={t.tag}
            onClick={() => {
              setAnchorEl(null);
              onInsert(t.tag);
            }}
          >
            <ListItemText primary={t.label} secondary={t.hint ? `${t.tag} · ${t.hint}` : t.tag} />
          </MenuItem>
        ))}
        {hasCustom && <Divider />}
        {customVariables.length > 0 && (
          <ListSubheader sx={{ lineHeight: '32px' }}>This template&apos;s variables</ListSubheader>
        )}
        {customVariables.map((v) => {
          const tag = customTagText(v.name, v.fallback);
          return (
            <MenuItem
              key={v.name}
              data-testid="editor-merge-tag-variable"
              onClick={() => {
                setAnchorEl(null);
                onInsert(tag);
              }}
            >
              <ListItemText
                primary={v.name}
                secondary={tag}
                primaryTypographyProps={{ noWrap: true }}
                secondaryTypographyProps={{ noWrap: true }}
              />
            </MenuItem>
          );
        })}
        {allowCustomVariables && (
          <MenuItem
            data-testid="editor-merge-tag-custom"
            onClick={() => {
              openCustomRef.current = true;
              setAnchorEl(null);
            }}
          >
            <ListItemText
              primary="Custom variable…"
              secondary={CUSTOM_VARIABLE_HELP}
              secondaryTypographyProps={{ sx: { whiteSpace: 'normal' } }}
            />
          </MenuItem>
        )}
      </Menu>
      {allowCustomVariables && (
        <CustomVariableDialog
          open={customOpen}
          onOpenChange={setCustomOpen}
          existing={customVariables.map((v) => v.name)}
          onInsert={onInsert}
          forLink={forLink}
        />
      )}
    </>
  );
}
