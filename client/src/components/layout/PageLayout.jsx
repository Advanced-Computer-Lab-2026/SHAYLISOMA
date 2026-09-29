import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import NavigateNextRounded from '@mui/icons-material/NavigateNextRounded';
import Box from '@mui/material/Box';
import Breadcrumbs from '@mui/material/Breadcrumbs';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router-dom';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

/**
 * Every page: title + breadcrumbs + Back button + actions (AGENTS.md §7.2, §7.3 rule 1).
 *
 *   <PageLayout
 *     title="CSEN 301 · Data Structures"
 *     breadcrumbs={[{ label: 'Course catalogue', to: '/courses' }, { label: 'CSEN 301' }]}
 *     actions={<Button variant="contained">Edit course</Button>}
 *   >…</PageLayout>
 *
 * The Back button appears automatically when there are 2+ breadcrumbs (goes to the previous one),
 * or when you pass `backTo`. Never rely on the browser's back button.
 */
export default function PageLayout({
  title,
  subtitle,
  breadcrumbs = [],
  backTo,
  actions,
  children,
}) {
  useDocumentTitle(title);
  const back = backTo ?? (breadcrumbs.length > 1 ? breadcrumbs.at(-2).to : undefined);

  return (
    <Box>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{
          mb: 3,
          justifyContent: 'space-between',
          alignItems: { xs: 'stretch', sm: 'flex-end' },
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          {breadcrumbs.length > 1 && (
            <Breadcrumbs
              separator={<NavigateNextRounded sx={{ fontSize: 16 }} />}
              sx={{ mb: 1, typography: 'body2' }}
            >
              {breadcrumbs.map((crumb, index) =>
                crumb.to && index < breadcrumbs.length - 1 ? (
                  <Link
                    sx={{ color: 'text.secondary' }}
                    key={crumb.label}
                    component={RouterLink}
                    to={crumb.to}
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <Typography
                    sx={{ color: 'text.primary' }}
                    key={crumb.label}
                    variant="body2"
                    aria-current="page"
                  >
                    {crumb.label}
                  </Typography>
                ),
              )}
            </Breadcrumbs>
          )}
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            {back && (
              <Tooltip title="Back">
                <IconButton
                  component={RouterLink}
                  to={back}
                  aria-label="Back"
                  size="small"
                  sx={{ ml: -0.75 }}
                >
                  <ArrowBackRounded fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            <Typography variant="h5" component="h1" noWrap>
              {title}
            </Typography>
          </Stack>
          {subtitle && (
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
              {subtitle}
            </Typography>
          )}
        </Box>
        {actions && (
          <Stack direction="row" spacing={1} sx={{ flexShrink: 0, alignItems: 'center' }}>
            {actions}
          </Stack>
        )}
      </Stack>
      {children}
    </Box>
  );
}
