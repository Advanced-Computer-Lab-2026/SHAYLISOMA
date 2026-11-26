import MenuRounded from '@mui/icons-material/MenuRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import BrandMark from '../common/BrandMark';
import SearchPill from './SearchPill';

/** Phones and small tablets only: menu button, brand, search. On desktop the rail does this. */
export default function TopBar({ onMenuClick }) {
  return (
    <Box component="header" sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 0.5, pb: 1 }}>
      <IconButton edge="start" onClick={onMenuClick} aria-label="Open navigation menu">
        <MenuRounded />
      </IconButton>
      <BrandMark size={24} />
      <Box sx={{ flex: 1 }} />
      <SearchPill compact />
    </Box>
  );
}
