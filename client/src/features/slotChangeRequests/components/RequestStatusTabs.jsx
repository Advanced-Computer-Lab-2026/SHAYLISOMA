import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import { REQUEST_STATUSES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { focusRing } from '../../../theme/tokens';

export default function RequestStatusTabs({ value, onChange, total }) {
  return (
    <Tabs
      aria-label="Filter requests by status"
      value={value}
      onChange={(_event, status) => onChange(status)}
      sx={{
        width: '100%',
        minHeight: 40,
        '& .MuiTabs-indicator': { display: 'none' },
        '& .MuiTabs-list': { flexWrap: 'wrap', gap: 0.5 },
        '& .MuiTab-root': {
          minHeight: 36,
          minWidth: 0,
          px: 1.5,
          borderRadius: 999,
          textTransform: 'none',
        },
        '& .MuiTab-root.Mui-selected': { bgcolor: 'primary.main', color: 'primary.contrastText' },
        '& .MuiTab-root.Mui-focusVisible': { boxShadow: `inset ${focusRing}` },
      }}
    >
      {['ALL', ...Object.values(REQUEST_STATUSES)].map((status) => {
        const label = status === 'ALL' ? 'All' : labelFor(status);
        return (
          <Tab
            key={status}
            value={status}
            label={status === value && typeof total === 'number' ? `${label} (${total})` : label}
          />
        );
      })}
    </Tabs>
  );
}
