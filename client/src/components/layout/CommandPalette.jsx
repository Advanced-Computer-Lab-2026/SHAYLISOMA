import SearchRounded from '@mui/icons-material/SearchRounded';
import Box from '@mui/material/Box';
import Dialog from '@mui/material/Dialog';
import InputBase from '@mui/material/InputBase';
import Typography from '@mui/material/Typography';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROLES } from '../../constants/enums';
import { labelFor } from '../../constants/labels';
import { getNavigation } from '../../constants/navigation';
import { useAuth } from '../../hooks/useAuth';
import { useDebounce } from '../../hooks/useDebounce';
import { studentsApi } from '../../features/students/api';
import { duration, ease } from '../../motion';
import { liquid, shadows } from '../../theme/tokens';
import { PaletteContext } from './commandPaletteContext';

const MAX_RESULTS = 8;
// Only roles that may open the student directory get student results
const STUDENT_SEARCH_ROLES = [ROLES.COORDINATOR, ROLES.ADMIN];

/**
 * ⌘/Ctrl + K anywhere: jump to a page, or (staff) to a student. Wraps the logged-in app.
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
  const [students, setStudents] = useState([]);
  const term = useDebounce(query.trim(), 200);
  const canSearchStudents = STUDENT_SEARCH_ROLES.includes(user?.role);

  // Staff: matching students from the directory (REQ-7 search), max 5
  useEffect(() => {
    if (!canSearchStudents || term.length < 2) return undefined;
    let current = true;
    studentsApi
      .list({ search: term, limit: 5 })
      .then(({ data }) => current && setStudents(data ?? []))
      .catch(() => current && setStudents([]));
    return () => {
      current = false;
    };
  }, [term, canSearchStudents]);

  const results = useMemo(() => {
    const lower = query.trim().toLowerCase();
    const pages = [...getNavigation(user), { label: 'My profile', path: '/profile' }]
      .filter((item) => !lower || item.label.toLowerCase().includes(lower))
      .map((item) => ({ key: item.path, label: item.label, kind: 'Page', to: item.path }));
    const people =
      canSearchStudents && term.length >= 2
        ? students.map((student) => ({
            key: student._id,
            label: `${student.fullName} · ${student.studentProfile?.studentId ?? ''}`,
            kind: labelFor(student.studentProfile?.workflowStatus),
            to: `/students?selected=${student._id}`,
          }))
        : [];
    return [...pages, ...people].slice(0, MAX_RESULTS);
  }, [query, term, students, user, canSearchStudents]);

  const selected = Math.min(active, Math.max(0, results.length - 1));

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
          placeholder={canSearchStudents ? 'Jump to a page or student…' : 'Jump to a page…'}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          slotProps={{
            input: {
              'aria-label': 'Search pages',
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
        sx={{ p: 0.75, maxHeight: 340, overflowY: 'auto' }}
      >
        {results.length === 0 && (
          <Typography sx={{ px: 2, py: 3, color: 'text.secondary', textAlign: 'center' }}>
            Nothing matches “{query}”.
          </Typography>
        )}
        {results.map((result, index) => (
          <Box
            key={result.key}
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
            <span>{result.label}</span>
            <Typography component="span" sx={{ fontSize: 12, color: 'text.secondary' }}>
              {result.kind}
            </Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
