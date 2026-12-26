// FitMyJob addition (docs/email-marketing-ses 2.8, locked 48): the add menu's Sections tab.
// The built-ins in groups (sections.ts, with the brand), Insert jobs…, then My sections
// from the server, each with Rename and Delete. Picking one inserts a copy with fresh ids.
import React, { useEffect, useMemo, useState } from 'react';

import { MoreVertOutlined, WorkOutlineOutlined } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  Menu,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';

import { type SavedSection, SECTION_CATEGORY_LABELS, useEditorBrand, useEditorServices } from '../../../../../EditorServices';
import FragmentPreview from '../../../../../FragmentPreview';
import { SECTION_GROUPS, type SectionItem } from '../../../../../sections';
import type { DocumentFragment } from '../../../../editor/fragments';

const NAME_MAX = 80;
// The narrowest card: two in a row in the 560 px menu (and always two on a phone).
const CARD_MIN = 180;

const CARD_SX = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'stretch',
  textAlign: 'left',
  border: '1px solid',
  borderColor: 'cadet.300',
  borderRadius: 1,
  overflow: 'hidden',
  bgcolor: 'background.paper',
  '&:hover, &:focus-visible': { borderColor: 'primary.main', boxShadow: 1 },
} as const;

function GroupTitle({ children }: { children: React.ReactNode }) {
  return (
    <Typography variant="overline" component="p" sx={{ color: 'text.secondary', mt: 1.5, mb: 0.5, lineHeight: 1.6 }}>
      {children}
    </Typography>
  );
}

function BuiltInCard({
  item,
  onPick,
  onInsertJobs,
}: {
  item: SectionItem;
  onPick: (fragment: DocumentFragment) => void;
  onInsertJobs?: () => void;
}) {
  const brand = useEditorBrand();
  const fragment = useMemo(() => item.build?.(brand), [item, brand]);

  if (item.action === 'insert-jobs') {
    if (!onInsertJobs) return null;
    return (
      <ButtonBase sx={{ ...CARD_SX, justifyContent: 'center', minHeight: 112 }} onClick={onInsertJobs} data-testid="section-jobs_insert">
        <WorkOutlineOutlined sx={{ alignSelf: 'center', color: 'primary.main', mb: 0.5 }} />
        <Typography variant="body2" sx={{ textAlign: 'center', fontWeight: 600 }}>
          {item.label}
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center', px: 1 }}>
          Search live jobs and add them as cards
        </Typography>
      </ButtonBase>
    );
  }
  if (!fragment) return null;
  return (
    <ButtonBase sx={CARD_SX} onClick={() => onPick(fragment)} data-testid={`section-${item.key}`} aria-label={`Insert ${item.label}`}>
      <FragmentPreview fragment={fragment} />
      <Typography variant="body2" sx={{ px: 1, py: 0.75, borderTop: '1px solid', borderColor: 'cadet.300' }}>
        {item.label}
      </Typography>
    </ButtonBase>
  );
}

function MySectionCard({
  section,
  onPick,
  onRename,
  onDelete,
}: {
  section: SavedSection;
  onPick: () => void;
  onRename?: () => void;
  onDelete?: () => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const fragment = useMemo(() => ({ rootId: section.rootId, blocks: section.blocks }), [section]);
  return (
    <Box sx={{ position: 'relative' }} data-testid="my-section" data-name={section.name}>
      <ButtonBase sx={{ ...CARD_SX, width: '100%' }} onClick={onPick} aria-label={`Insert ${section.name}`}>
        <FragmentPreview fragment={fragment} />
        <Box sx={{ px: 1, py: 0.75, pr: 4, borderTop: '1px solid', borderColor: 'cadet.300' }}>
          <Typography variant="body2" noWrap title={section.name}>
            {section.name}
          </Typography>
          <Typography variant="caption" color="text.secondary" noWrap component="p">
            {SECTION_CATEGORY_LABELS[section.category] ?? 'Other'}
            {section.createdByName ? ` · ${section.createdByName}` : ''}
          </Typography>
        </Box>
      </ButtonBase>
      {(onRename || onDelete) && (
        <>
          <IconButton
            size="small"
            sx={{ position: 'absolute', right: 2, bottom: 6 }}
            aria-label={`More for ${section.name}`}
            onClick={(ev) => setAnchor(ev.currentTarget)}
          >
            <MoreVertOutlined fontSize="small" />
          </IconButton>
          <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
            {onRename && (
              <MenuItem
                onClick={() => {
                  setAnchor(null);
                  onRename();
                }}
              >
                Rename
              </MenuItem>
            )}
            {onDelete && (
              <MenuItem
                onClick={() => {
                  setAnchor(null);
                  onDelete();
                }}
                sx={{ color: 'error.main' }}
              >
                Delete
              </MenuItem>
            )}
          </Menu>
        </>
      )}
    </Box>
  );
}

type Props = {
  onSelectFragment: (fragment: DocumentFragment) => void;
  onInsertJobs?: () => void;
};

export default function SectionsMenu({ onSelectFragment, onInsertJobs }: Props) {
  const { listSections, renameSection, deleteSection } = useEditorServices();
  const [mine, setMine] = useState<SavedSection[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<SavedSection | null>(null);
  const [newName, setNewName] = useState('');
  const [deleting, setDeleting] = useState<SavedSection | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!listSections) return;
    let live = true;
    listSections()
      .then((items) => live && setMine(items))
      .catch((err) => live && setLoadError(err instanceof Error ? err.message : 'Your sections could not be loaded.'));
    return () => {
      live = false;
    };
  }, [listSections]);

  const trimmed = newName.trim();
  const renameValid = trimmed.length > 0 && trimmed.length <= NAME_MAX;

  const doRename = async () => {
    if (!renaming || !renameSection || !renameValid) return;
    setBusy(true);
    setActionError(null);
    try {
      const saved = await renameSection(renaming._id, trimmed);
      setMine((list) => list?.map((s) => (s._id === saved._id ? saved : s)) ?? null);
      setRenaming(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'The section could not be renamed.');
    } finally {
      setBusy(false);
    }
  };

  const doDelete = async () => {
    if (!deleting || !deleteSection) return;
    setBusy(true);
    setActionError(null);
    try {
      await deleteSection(deleting._id);
      setMine((list) => list?.filter((s) => s._id !== deleting._id) ?? null);
      setDeleting(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'The section could not be deleted.');
    } finally {
      setBusy(false);
    }
  };

  const grid = {
    display: 'grid',
    gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: `repeat(auto-fill, minmax(${CARD_MIN}px, 1fr))` },
    gap: 1,
  };

  return (
    <Box sx={{ px: 1.5, pb: 1.5 }} data-testid="sections-menu">
      {SECTION_GROUPS.map((group) => (
        <Box key={group.key}>
          <GroupTitle>{group.label}</GroupTitle>
          <Box sx={grid}>
            {group.items.map((item) => (
              <BuiltInCard key={item.key} item={item} onPick={onSelectFragment} onInsertJobs={onInsertJobs} />
            ))}
          </Box>
        </Box>
      ))}

      {listSections && (
        <Box data-testid="my-sections">
          <GroupTitle>My sections</GroupTitle>
          {loadError && <Alert severity="error">{loadError}</Alert>}
          {!loadError && mine === null && (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
              <CircularProgress size={20} />
            </Box>
          )}
          {mine && mine.length === 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>
              None yet. Select a Container or Columns block and use Save as section in its menu.
            </Typography>
          )}
          {mine && mine.length > 0 && (
            <Box sx={grid}>
              {mine.map((section) => (
                <MySectionCard
                  key={section._id}
                  section={section}
                  onPick={() => onSelectFragment({ rootId: section.rootId, blocks: section.blocks })}
                  onRename={
                    renameSection
                      ? () => {
                          setActionError(null);
                          setNewName(section.name);
                          setRenaming(section);
                        }
                      : undefined
                  }
                  onDelete={
                    deleteSection
                      ? () => {
                          setActionError(null);
                          setDeleting(section);
                        }
                      : undefined
                  }
                />
              ))}
            </Box>
          )}
        </Box>
      )}

      <Dialog open={!!renaming} onClose={() => !busy && setRenaming(null)} fullWidth maxWidth="xs">
        <DialogTitle>Rename section</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            margin="dense"
            label="Name"
            value={newName}
            onChange={(ev) => setNewName(ev.target.value)}
            onKeyDown={(ev) => ev.key === 'Enter' && void doRename()}
            error={trimmed.length > NAME_MAX}
            helperText={`${trimmed.length}/${NAME_MAX}`}
            inputProps={{ 'data-testid': 'rename-section-name' }}
          />
          {actionError && <Alert severity="error">{actionError}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRenaming(null)} disabled={busy}>
            Cancel
          </Button>
          <Button variant="contained" onClick={() => void doRename()} disabled={busy || !renameValid}>
            Rename
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!deleting} onClose={() => !busy && setDeleting(null)} fullWidth maxWidth="xs">
        <DialogTitle>Delete "{deleting?.name}"?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            It leaves My sections for every admin. Templates that already use it don't change.
          </DialogContentText>
          {actionError && (
            <Alert severity="error" sx={{ mt: 1 }}>
              {actionError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleting(null)} disabled={busy}>
            Cancel
          </Button>
          <Button color="error" variant="contained" onClick={() => void doDelete()} disabled={busy}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
