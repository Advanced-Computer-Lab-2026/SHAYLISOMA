import MenuRounded from '@mui/icons-material/MenuRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import BrandMark from '../common/BrandMark';
import SearchPill from './SearchPill';
import { glassBead } from './shellGlass';

/**
 * Phones and small tablets only: menu button (a glass bead), brand, search. On desktop the rail
 * does this.
 */
export default function TopBar({ onMenuClick }) {
  return (
    <Box component="header" sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 0.5, pb: 1 }}>
      <IconButton
        onClick={onMenuClick}
        aria-label="Open navigation menu"
        sx={{ ...glassBead, width: 38, height: 38, borderRadius: '50%', mr: 0.5 }}
      >
        <MenuRounded sx={{ fontSize: 20 }} />
      </IconButton>
      <BrandMark size={24} />
      <Box sx={{ flex: 1 }} />
      <SearchPill compact />
    </Box>
  );
}
