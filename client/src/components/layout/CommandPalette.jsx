import KeyboardReturnRounded from '@mui/icons-material/KeyboardReturnRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import Box from '@mui/material/Box';
import Dialog from '@mui/material/Dialog';
import InputBase from '@mui/material/InputBase';
import Typography from '@mui/material/Typography';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getNavigation } from '../../constants/navigation';
import { useAuth } from '../../hooks/useAuth';
import { spring } from '../../motion';

/**
 * Ctrl/⌘ + K: jump anywhere. Lists every page the user's role can open (from navigation.js).
 * Slices can later add search results (students, courses, requests) as extra groups.
 */
export default function CommandPalette({ open, onClose }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      slotProps={{ paper: { sx: { alignSelf: 'flex-start', mt: '14vh', overflow: 'hidden' } } }}
    >
      {open && <PaletteBody onClose={onClose} />}
    </Dialog>
  );
}

function PaletteBody({ onClose }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    return getNavigation(user).filter(
      (item) => !term || item.label.toLowerCase().includes(term) || item.path.includes(term),
    );
  }, [query, user]);

  const selected = Math.min(active, Math.max(0, results.length - 1));

  const open = (item) => {
    onClose();
    navigate(item.path);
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
      open(results[selected]);
    }
  };

  return (
    <Box onKeyDown={handleKeyDown}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          px: 3,
          py: 2.25,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <SearchRounded sx={{ color: 'text.secondary' }} />
        <InputBase
          autoFocus
          fullWidth
          placeholder="Where do you want to go?"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          slotProps={{ input: { 'aria-label': 'Search pages' } }}
          sx={{ fontSize: '1.0625rem' }}
        />
        <Box
          component="kbd"
          sx={{
            px: 1,
            py: 0.25,
            borderRadius: 1.5,
            bgcolor: 'grey.50',
            border: 1,
            borderColor: 'divider',
            fontFamily: (t) => t.typography.mono.fontFamily,
            fontSize: 11,
            color: 'text.secondary',
          }}
        >
          ESC
        </Box>
      </Box>

      <Box role="listbox" aria-label="Pages" sx={{ p: 1, maxHeight: 360, overflowY: 'auto' }}>
        {results.length === 0 && (
          <Typography sx={{ px: 2, py: 3, color: 'text.secondary', textAlign: 'center' }}>
            Nothing matches “{query}”.
          </Typography>
        )}
        {results.map((item, index) => {
          const Icon = item.icon;
          const isActive = index === selected;
          return (
            <Box
              key={item.path}
              role="option"
              aria-selected={isActive}
              onMouseEnter={() => setActive(index)}
              onClick={() => open(item)}
              component={motion.div}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(index, 8) * 0.025 }}
              sx={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                px: 1.5,
                py: 1.25,
                borderRadius: '14px',
                cursor: 'pointer',
              }}
            >
              <AnimatePresence>
                {isActive && (
                  <Box
                    component={motion.span}
                    layoutId="palette-active"
                    transition={spring.snappy}
                    sx={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: '14px',
                      bgcolor: 'grey.50',
                    }}
                  />
                )}
              </AnimatePresence>
              <Box
                sx={{
                  position: 'relative',
                  width: 36,
                  height: 36,
                  borderRadius: '11px',
                  display: 'grid',
                  placeItems: 'center',
                  bgcolor: isActive ? 'primary.main' : 'grey.50',
                  color: isActive ? '#fff' : 'text.primary',
                  transition: 'background-color 160ms, color 160ms',
                }}
              >
                <Icon sx={{ fontSize: 19 }} />
              </Box>
              <Typography sx={{ position: 'relative', flexGrow: 1, fontWeight: 500 }}>
                {item.label}
              </Typography>
              <Typography
                variant="mono"
                sx={{ position: 'relative', fontSize: 11, color: 'text.secondary' }}
              >
                {item.path}
              </Typography>
              {isActive && (
                <KeyboardReturnRounded
                  sx={{ position: 'relative', fontSize: 16, color: 'text.secondary' }}
                />
              )}
            </Box>
          );
        })}
      </Box>

      <Box
        sx={{
          display: 'flex',
          gap: 2,
          px: 3,
          py: 1.5,
          borderTop: 1,
          borderColor: 'divider',
          bgcolor: 'grey.50',
        }}
      >
        {['↑ ↓  MOVE', '↵  OPEN', 'ESC  CLOSE'].map((hint) => (
          <Typography
            key={hint}
            variant="overline"
            sx={{ color: 'text.secondary', lineHeight: 1.4 }}
          >
            {hint}
          </Typography>
        ))}
      </Box>
    </Box>
  );
}
