import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { Fragment } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { RevealText } from '../../motion';

/**
 * Every page: breadcrumbs + Back button + title + actions (AGENTS.md §7.2, §7.3 rule 1).
 *
 *   <PageLayout
 *     title="CSEN 301 · Data Structures"
 *     breadcrumbs={[{ label: 'Course catalogue', to: '/courses' }, { label: 'CSEN 301' }]}
 *     actions={<Button variant="contained">Edit course</Button>}
 *   >…</PageLayout>
 *
 * The Back button appears automatically with 2+ breadcrumbs (it goes to the previous one), or
 * when you pass `backTo`. Never rely on the browser's back button.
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
        direction={{ xs: 'column', md: 'row' }}
        spacing={2.5}
        sx={{
          mb: 4,
          justifyContent: 'space-between',
          alignItems: { xs: 'stretch', md: 'flex-end' },
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          {breadcrumbs.length > 1 && (
            <Box component="nav" aria-label="Breadcrumb" sx={{ mb: 1.5 }}>
              <Box
                component="ol"
                sx={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 1,
                  listStyle: 'none',
                  m: 0,
                  p: 0,
                }}
              >
                {breadcrumbs.map((crumb, index) => {
                  const last = index === breadcrumbs.length - 1;
                  return (
                    <Fragment key={crumb.label}>
                      <Box component="li">
                        {crumb.to && !last ? (
                          <Link
                            component={RouterLink}
                            to={crumb.to}
                            variant="overline"
                            sx={{ color: 'text.secondary', '&:hover': { color: 'text.primary' } }}
                          >
                            {crumb.label}
                          </Link>
                        ) : (
                          <Typography
                            variant="overline"
                            aria-current="page"
                            sx={{ color: 'text.primary' }}
                          >
                            {crumb.label}
                          </Typography>
                        )}
                      </Box>
                      {!last && (
                        <Box component="li" aria-hidden sx={{ color: 'grey.300', fontSize: 12 }}>
                          /
                        </Box>
                      )}
                    </Fragment>
                  );
                })}
              </Box>
            </Box>
          )}
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            {back && (
              <Tooltip title="Back">
                <IconButton
                  component={RouterLink}
                  to={back}
                  aria-label="Back"
                  sx={{
                    width: 40,
                    height: 40,
                    borderRadius: '50%',
                    border: 1,
                    borderColor: 'divider',
                    bgcolor: 'background.paper',
                  }}
                >
                  <ArrowBackRounded fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            <Typography variant="h4" component="h1" sx={{ minWidth: 0 }}>
              <RevealText>{title}</RevealText>
            </Typography>
          </Stack>
          {subtitle && <Typography sx={{ color: 'text.secondary', mt: 1 }}>{subtitle}</Typography>}
        </Box>
        {actions && (
          <Stack direction="row" spacing={1.25} sx={{ flexShrink: 0, alignItems: 'center' }}>
            {actions}
          </Stack>
        )}
      </Stack>
      {children}
    </Box>
  );
}
