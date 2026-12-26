// FitMyJob addition (docs/email-marketing-ses 2.8, locked 48): the Image panel's Choose
// from library. Earlier uploads (listImages), newest first, with search and Load more.
// Hide only takes an image off this list: the file stays, as sent emails point at it.
import React, { useCallback, useEffect, useRef, useState } from 'react';

import { SearchOutlined, VisibilityOffOutlined } from '@mui/icons-material';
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
  InputAdornment,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';

import { type LibraryImage, useEditorServices } from '../../../../EditorServices';

const DEBOUNCE_MS = 300;

function sizeText(image: LibraryImage): string {
  const kb = Math.max(1, Math.round(image.bytes / 1024));
  const bytes = kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
  return image.width && image.height ? `${image.width}×${image.height} · ${bytes}` : bytes;
}

type Props = {
  open: boolean;
  onClose: () => void;
  onPick: (image: LibraryImage) => void;
};

export default function ImageLibraryDialog({ open, onClose, onPick }: Props) {
  const { listImages, hideImage } = useEditorServices();
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));

  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<LibraryImage[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hiding, setHiding] = useState<LibraryImage | null>(null);
  const [hideBusy, setHideBusy] = useState(false);
  const [hideError, setHideError] = useState<string | null>(null);
  // The newest request wins: an older page or search that lands late is dropped.
  const requestRef = useRef(0);
  const lastRef = useRef<{ q: string; p: number }>({ q: '', p: 1 });

  const load = useCallback(
    async (q: string, p: number) => {
      if (!listImages) return;
      const id = ++requestRef.current;
      lastRef.current = { q, p };
      setLoading(true);
      setError(null);
      try {
        const res = await listImages({ search: q || undefined, page: p });
        if (id !== requestRef.current) return;
        setItems((list) => (p === 1 ? res.items : [...list, ...res.items.filter((i) => !list.some((x) => x._id === i._id))]));
        setTotal(res.total);
        setPage(p);
      } catch (err) {
        if (id !== requestRef.current) return;
        setError(err instanceof Error ? err.message : 'The library could not be loaded.');
      } finally {
        if (id === requestRef.current) setLoading(false);
      }
    },
    [listImages],
  );

  useEffect(() => {
    if (open) {
      setSearch('');
      setQuery('');
      setItems([]);
      setTotal(0);
      void load('', 1);
    }
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    const q = search.trim();
    if (q === query) return;
    const t = setTimeout(() => {
      setQuery(q);
      void load(q, 1);
    }, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [search, query, open, load]);

  const doHide = async () => {
    if (!hiding || !hideImage) return;
    setHideBusy(true);
    setHideError(null);
    try {
      await hideImage(hiding._id);
      setItems((list) => list.filter((i) => i._id !== hiding._id));
      setTotal((t) => Math.max(0, t - 1));
      setHiding(null);
    } catch (err) {
      setHideError(err instanceof Error ? err.message : 'The image could not be hidden.');
    } finally {
      setHideBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullScreen={fullScreen} fullWidth maxWidth="md" data-testid="image-library">
      <DialogTitle>Image library</DialogTitle>
      <DialogContent dividers sx={{ px: { xs: 2, sm: 3 } }}>
        <TextField
          fullWidth
          size="small"
          placeholder="Search by file name"
          value={search}
          onChange={(ev) => setSearch(ev.target.value)}
          inputProps={{ 'data-testid': 'library-search', 'aria-label': 'Search images' }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchOutlined fontSize="small" />
              </InputAdornment>
            ),
          }}
          sx={{ mb: 2 }}
        />
        {error && (
          <Alert
            severity="error"
            sx={{ mb: 2 }}
            action={
              <Button color="inherit" size="small" onClick={() => void load(lastRef.current.q, lastRef.current.p)}>
                Retry
              </Button>
            }
          >
            {error}
          </Alert>
        )}
        {!loading && !error && items.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
            {query ? `No images match "${query}".` : 'No images yet. Upload one and it shows here.'}
          </Typography>
        )}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(auto-fill, minmax(160px, 1fr))' },
            gap: 1.5,
          }}
        >
          {items.map((image) => (
            <Box
              key={image._id}
              sx={{ position: 'relative', border: '1px solid', borderColor: 'divider', borderRadius: 1, overflow: 'hidden' }}
              data-testid="library-image"
              data-url={image.url}
            >
              <ButtonBase
                onClick={() => onPick(image)}
                aria-label={`Use ${image.originalName}`}
                sx={{ display: 'block', width: '100%', textAlign: 'left', '&:hover img, &:focus-visible img': { opacity: 0.85 } }}
              >
                <Box
                  sx={{
                    height: 120,
                    bgcolor: 'grey.100',
                    backgroundImage:
                      'linear-gradient(45deg,#eee 25%,transparent 25%),linear-gradient(-45deg,#eee 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#eee 75%),linear-gradient(-45deg,transparent 75%,#eee 75%)',
                    backgroundSize: '16px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <img
                    src={image.url}
                    alt=""
                    loading="lazy"
                    style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block' }}
                  />
                </Box>
                <Box sx={{ px: 1, py: 0.75, pr: hideImage ? 4.5 : 1 }}>
                  <Typography variant="body2" noWrap title={image.originalName}>
                    {image.originalName}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap component="p">
                    {sizeText(image)}
                  </Typography>
                </Box>
              </ButtonBase>
              {hideImage && (
                <Tooltip title="Hide from library">
                  <IconButton
                    size="small"
                    sx={{ position: 'absolute', right: 4, bottom: 8 }}
                    aria-label={`Hide ${image.originalName}`}
                    data-testid="library-hide"
                    onClick={() => {
                      setHideError(null);
                      setHiding(image);
                    }}
                  >
                    <VisibilityOffOutlined fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
            </Box>
          ))}
        </Box>
        {loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
            <CircularProgress size={24} />
          </Box>
        )}
        {!loading && !error && items.length < total && (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
            <Button variant="outlined" onClick={() => void load(query, page + 1)} data-testid="library-more">
              Load more
            </Button>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>

      <Dialog open={!!hiding} onClose={() => !hideBusy && setHiding(null)} fullWidth maxWidth="xs">
        <DialogTitle>Hide this image?</DialogTitle>
        <DialogContent>
          <DialogContentText>It stays in emails already sent; it only leaves this list.</DialogContentText>
          {hideError && (
            <Alert severity="error" sx={{ mt: 1 }}>
              {hideError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHiding(null)} disabled={hideBusy}>
            Cancel
          </Button>
          <Button variant="contained" onClick={() => void doHide()} disabled={hideBusy} data-testid="library-hide-confirm">
            Hide
          </Button>
        </DialogActions>
      </Dialog>
    </Dialog>
  );
}
