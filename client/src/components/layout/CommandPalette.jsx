import SearchRounded from '@mui/icons-material/SearchRounded';
import Box from '@mui/material/Box';
import Dialog from '@mui/material/Dialog';
import InputBase from '@mui/material/InputBase';
import Typography from '@mui/material/Typography';
import { motion } from 'motion/react';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getNavigation } from '../../constants/navigation';
import { useAuth } from '../../hooks/useAuth';
import { useDebounce } from '../../hooks/useDebounce';
import { duration, ease } from '../../motion';
import { liquid, shadows } from '../../theme/tokens';
import { PaletteContext } from './commandPaletteContext';
import { actionResults, searchRecords } from './paletteSearch';

const MAX_PAGES = 5;

/**
 * ⌘/Ctrl + K anywhere: search the whole app. Pages, things you can do, and every record the
 * signed-in role may open (students, advisors, accounts, courses, offerings, terms, your own
 * courses and notifications). Wraps the logged-in app.
 * ↑/↓ moves the highlight, Enter opens, Esc or a click outside closes.
 * A liquid-glass sheet; the highlighted result is a flat red-tinted glass row.
 */
export function CommandPaletteProvider({ children }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((current) => !current);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const value = useMemo(() => ({ openPalette: () => setOpen(true) }), []);

  return (
    <PaletteContext.Provider value={value}>
      {children}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth={false}
        slotProps={{
          paper: {
            sx: {
              ...liquid.card,
              // More white under the glass so results stay readable over any page, and a soft
              // floating shadow (floating sheets are the one place a shadow is allowed)
              background: 'rgba(255,255,255,.88)',
              boxShadow: shadows.md,
              borderRadius: '22px',
              width: 560,
              maxWidth: 'calc(100vw - 32px)',
              alignSelf: 'flex-start',
              m: 0,
              mt: '14vh',
            },
          },
          transition: { timeout: 200 },
        }}
      >
        {open && <PaletteBody onClose={() => setOpen(false)} />}
      </Dialog>
    </PaletteContext.Provider>
  );
}

function PaletteBody({ onClose }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  // Records found on the server for the debounced text, kept with the text they answer
  const [found, setFound] = useState({ term: '', rows: [] });
  const term = useDebounce(query.trim(), 200);

  useEffect(() => {
    if (term.length < 2) return undefined;
    let current = true;
    const search = async () => {
      const rows = await searchRecords(user, term);
      if (current) setFound({ term, rows });
    };
    void search();
    return () => {
      current = false;
    };
  }, [term, user]);

  const typed = query.trim();
  const searching = typed.length >= 2 && found.term !== typed;

  const results = useMemo(() => {
    const lower = typed.toLowerCase();
    const pages = [...getNavigation(user), { label: 'My profile', path: '/profile' }]
      .filter((item) => !lower || item.label.toLowerCase().includes(lower))
      .slice(0, lower ? MAX_PAGES : undefined)
      .map((item) => ({
        key: item.path,
        label: item.label,
        kind: 'Page',
        group: 'Pages',
        to: item.path,
      }));
    // Records stay on screen while the next answer loads, so the list never blinks empty
    const records = typed.length >= 2 ? found.rows : [];
    return [...actionResults(user, lower), ...pages, ...records];
  }, [typed, found, user]);

  const selected = Math.min(active, Math.max(0, results.length - 1));

  useEffect(() => {
    document.getElementById(`palette-option-${selected}`)?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  const go = (result) => {
    onClose();
    navigate(result.to);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => Math.min(index + 1, results.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter' && results[selected]) {
      event.preventDefault();
      go(results[selected]);
    }
  };

  return (
    <Box onKeyDown={handleKeyDown}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.25,
          px: 2.25,
          height: 56,
          borderBottom: '1px solid rgba(17,17,17,.06)',
        }}
      >
        <SearchRounded sx={{ fontSize: 19, color: 'text.secondary' }} />
        <InputBase
          autoFocus
          fullWidth
          placeholder="Search pages, people, courses, actions…"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          slotProps={{
            input: {
              'aria-label': 'Search the app',
              role: 'combobox',
              'aria-expanded': true,
              'aria-controls': 'palette-results',
              'aria-activedescendant': results[selected] ? `palette-option-${selected}` : undefined,
              autoComplete: 'off',
              spellCheck: false,
            },
          }}
          sx={{ fontSize: '1.0625rem' }}
        />
      </Box>

      <Box
        id="palette-results"
        role="listbox"
        aria-label="Results"
        sx={{ p: 0.75, maxHeight: 400, overflowY: 'auto' }}
      >
        {results.length === 0 && (
          <Typography sx={{ px: 2, py: 3, color: 'text.secondary', textAlign: 'center' }}>
            {searching ? 'Searching…' : `Nothing matches “${query}”.`}
          </Typography>
        )}
        {results.map((result, index) => (
          <Fragment key={result.key}>
            {result.group !== results[index - 1]?.group && (
              <Typography
                sx={{
                  px: 1.5,
                  pt: index ? 1.25 : 0.5,
                  pb: 0.5,
                  fontSize: 12,
                  color: 'text.secondary',
                }}
              >
                {result.group}
              </Typography>
            )}
            <Box
              id={`palette-option-${index}`}
              role="option"
              aria-selected={index === selected}
              component={motion.div}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: duration.fast,
                ease: ease.standard,
                delay: Math.min(index, 8) * 0.03,
              }}
              onMouseEnter={() => setActive(index)}
              onClick={() => go(result)}
              sx={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1.5,
                px: 1.5,
                py: 1.25,
                borderRadius: '12px',
                cursor: 'pointer',
                fontSize: '0.9375rem',
                border: '1px solid transparent',
                transition: 'background-color 150ms, border-color 150ms, color 150ms',
                ...(index === selected && {
                  ...liquid.tile,
                  color: 'accent.700',
                  fontWeight: 500,
                  background: 'rgba(253,236,238,.85)',
                }),
              }}
            >
              <Box
                component="span"
                sx={{
                  minWidth: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {result.label}
              </Box>
              <Typography
                component="span"
                sx={{ flexShrink: 0, fontSize: 12, color: 'text.secondary' }}
              >
                {result.kind}
              </Typography>
            </Box>
          </Fragment>
        ))}
      </Box>
    </Box>
  );
}
