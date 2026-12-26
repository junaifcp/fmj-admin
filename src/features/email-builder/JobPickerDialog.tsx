// FitMyJob addition (docs/email-marketing-ses 2.8, locked 48): Sections → Jobs → Insert
// jobs…. Searches live jobs (searchJobs), up to 6 are ticked, and they go in as one
// Container of job cards plus See all jobs. The cards are a copy of the jobs now: nothing
// fills jobs per recipient, and links get UTM at send (locked 29).
import React, { useEffect, useMemo, useState } from 'react';

import { InfoOutlined, SearchOutlined } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';

import type { DocumentFragment } from './documents/editor/fragments';
import { type JobCardItem, useEditorBrand, useEditorServices } from './EditorServices';
import { jobCardsFragment, jobMeta, jobTags, MAX_JOBS } from './jobCards';
import StopClicks from './StopClicks';

const DEBOUNCE_MS = 300;

type Props = {
  open: boolean;
  onClose: () => void;
  onInsert: (fragment: DocumentFragment) => void;
};

export default function JobPickerDialog({ open, onClose, onInsert }: Props) {
  const { searchJobs } = useEditorServices();
  const brand = useEditorBrand();
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));

  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<JobCardItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<JobCardItem[]>([]);
  const [limitHit, setLimitHit] = useState(false);

  // A fresh picker every time it opens.
  useEffect(() => {
    if (open) {
      setSearch('');
      setQuery('');
      setPicked([]);
      setLimitHit(false);
    }
  }, [open]);

  useEffect(() => {
    const t = window.setTimeout(() => setQuery(search.trim()), DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (!open || !searchJobs) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    searchJobs(query, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setResults(items);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'The jobs could not be loaded.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [open, query, searchJobs]);

  const pickedIds = useMemo(() => new Set(picked.map((j) => j.jobId)), [picked]);

  const toggle = (job: JobCardItem) => {
    if (pickedIds.has(job.jobId)) {
      setPicked((p) => p.filter((j) => j.jobId !== job.jobId));
      setLimitHit(false);
      return;
    }
    if (picked.length >= MAX_JOBS) {
      setLimitHit(true);
      return;
    }
    setPicked((p) => [...p, job]);
  };

  const insert = () => {
    if (!picked.length) return;
    onInsert(jobCardsFragment(picked, brand));
    onClose();
  };

  return (
    <StopClicks>
      <Dialog open={open} onClose={onClose} fullScreen={fullScreen} fullWidth maxWidth="sm" data-testid="job-picker">
        <DialogTitle>Insert jobs</DialogTitle>
        <DialogContent dividers sx={{ px: { xs: 2, sm: 3 } }}>
          <TextField
            fullWidth
            autoFocus
            size="small"
            placeholder="Search by job title or company"
            value={search}
            onChange={(ev) => setSearch(ev.target.value)}
            inputProps={{ 'aria-label': 'Search jobs', 'data-testid': 'job-search' }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchOutlined fontSize="small" />
                </InputAdornment>
              ),
              endAdornment: loading ? <CircularProgress size={16} /> : null,
            }}
          />
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
            Live jobs only. Tick up to {MAX_JOBS}; they go in in the order you tick them.
          </Typography>
          {limitHit && (
            <Alert severity="warning" sx={{ mt: 1 }} data-testid="job-limit">
              Up to {MAX_JOBS} jobs. Untick one to choose another.
            </Alert>
          )}
          {error && (
            <Alert severity="error" sx={{ mt: 1 }}>
              {error}
            </Alert>
          )}
          <List dense sx={{ mt: 1 }}>
            {results.map((job) => {
              const checked = pickedIds.has(job.jobId);
              return (
                <ListItemButton
                  key={job.jobId}
                  onClick={() => toggle(job)}
                  selected={checked}
                  data-testid="job-result"
                  sx={{ borderRadius: 1, alignItems: 'flex-start' }}
                >
                  <ListItemIcon sx={{ minWidth: 36, mt: 0.25 }}>
                    <Checkbox edge="start" size="small" checked={checked} tabIndex={-1} disableRipple />
                  </ListItemIcon>
                  <ListItemText
                    primary={job.title}
                    secondary={[jobMeta(job), jobTags(job)].filter(Boolean).join(' · ')}
                    primaryTypographyProps={{ fontWeight: 600 }}
                  />
                </ListItemButton>
              );
            })}
          </List>
          {!loading && !error && results.length === 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
              {query ? `No live jobs match "${query}".` : 'No live jobs right now.'}
            </Typography>
          )}
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', mt: 1, color: 'text.secondary' }}>
            <InfoOutlined fontSize="small" sx={{ mt: '2px' }} />
            <Typography variant="caption">
              These cards are a copy of the jobs now. They don't update if a job changes or closes.
            </Typography>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="contained" onClick={insert} disabled={!picked.length} data-testid="insert-jobs">
            {picked.length ? `Insert ${picked.length} job${picked.length > 1 ? 's' : ''}` : 'Insert jobs'}
          </Button>
        </DialogActions>
      </Dialog>
    </StopClicks>
  );
}
