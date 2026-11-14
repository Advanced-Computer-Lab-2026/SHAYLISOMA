import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { Fragment } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { RevealText } from '../../motion';
import SearchPill from './SearchPill';

/**
 * Every page: breadcrumbs + Back button + title, then actions and the ⌘K search pill on the
 * right (AGENTS.md §7.2, §7.3 rule 1).
 *
 *   <PageLayout
 *     title="CSEN 301 · Data Structures"
 *     breadcrumbs={[{ label: 'Course catalogue', to: '/courses' }, { label: 'CSEN 301' }]}
 *     actions={<Button variant="contained">Edit course</Button>}
 *   >…</PageLayout>
 *
 * The Back button appears automatically with 2+ breadcrumbs (it goes to the previous one), or
 * when you pass `backTo`. Never rely on the browser's back button. `subtitle` sits under the
 * title; `maxWidth` narrows the page (lists of text read better at ~760px). `showSearch={false}`
 * drops the ⌘K pill on pages whose own search box would sit next to it.
 */
export default function PageLayout({
  title,
  subtitle,
  breadcrumbs = [],
  backTo,
  actions,
  maxWidth,
  showSearch = true,
  children,
}) {
  useDocumentTitle(title);
  const back = backTo ?? (breadcrumbs.length > 1 ? breadcrumbs.at(-2).to : undefined);

  return (
    <Box>
      <Box
        component="header"
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: 2,
          rowGap: 1.5,
          mb: subtitle ? 2.5 : 2.75,
          minHeight: 44,
        }}
      >
        {back && (
          <Tooltip title="Back">
            <IconButton
              component={RouterLink}
              to={back}
              aria-label="Back"
              sx={{
                width: 34,
                height: 34,
                bgcolor: 'rgba(118,118,128,.12)',
                '&:hover': { bgcolor: 'rgba(255,255,255,.85)' },
              }}
            >
              <ArrowBackRounded sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>
        )}
        <Box sx={{ flex: '1 1 260px', minWidth: 0 }}>
          {breadcrumbs.length > 1 && (
            <Box component="nav" aria-label="Breadcrumb">
              <Box
                component="ol"
                sx={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 0.75,
                  listStyle: 'none',
                  m: 0,
                  p: 0,
                  fontSize: 12,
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
                            sx={{
                              fontSize: 12,
                              color: 'text.disabled',
                              '&:hover': { color: 'text.primary' },
                            }}
                          >
                            {crumb.label}
                          </Link>
                        ) : (
                          <Box
                            component="span"
                            aria-current="page"
                            sx={{ color: 'text.secondary' }}
                          >
                            {crumb.label}
                          </Box>
                        )}
                      </Box>
                      {!last && (
                        <Box component="li" aria-hidden sx={{ color: 'text.disabled' }}>
                          ›
                        </Box>
                      )}
                    </Fragment>
                  );
                })}
              </Box>
            </Box>
          )}
          <Typography variant="h4" component="h1" sx={{ minWidth: 0 }}>
            <RevealText>{title}</RevealText>
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          {actions}
          {showSearch && <SearchPill sx={{ display: { xs: 'none', md: 'flex' } }} />}
        </Box>
      </Box>
      {subtitle && (
        <Typography
          sx={{ color: 'text.secondary', fontSize: 15, mt: -1.5, mb: 2.75, maxWidth: 640 }}
        >
          {subtitle}
        </Typography>
      )}
      <Box sx={{ maxWidth }}>{children}</Box>
    </Box>
  );
}
