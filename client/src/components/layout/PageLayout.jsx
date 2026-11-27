import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { Fragment } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { RevealText } from '../../motion';
import { layout } from '../../theme/tokens';
import SearchPill from './SearchPill';
import { glassBead } from './shellGlass';

// One screen, less the shell's padding around the page
const SCREEN = `calc(${layout.screenHeight} - ${layout.shellGap * 2 + 16}px)`;

/**
 * Every page: breadcrumbs, then Back button + title + actions and the ⌘K search pill on one row,
 * then the one-sentence subtitle (docs/design-system.md §3.1).
 *
 *   <PageLayout
 *     title="CSEN 301 · Data Structures"
 *     breadcrumbs={[{ label: 'Course catalogue', to: '/courses' }, { label: 'CSEN 301' }]}
 *     actions={<Button variant="contained">Edit course</Button>}
 *   >…</PageLayout>
 *
 * The Back button appears automatically with 2+ breadcrumbs, or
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
  const navigate = useNavigate();
  const back = backTo ?? (breadcrumbs.length > 1 ? breadcrumbs.at(-2).to : undefined);

  // Breadcrumbs and subtitle line up with the title, not with the Back button
  const indent = back ? '54px' : 0;

  const crumbs =
    breadcrumbs.length > 1 ? (
      <Box component="nav" aria-label="Breadcrumb" sx={{ pl: indent, mb: 0.25 }}>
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
            fontSize: 13,
          }}
        >
          {breadcrumbs.map((crumb, index) => {
            const last = index === breadcrumbs.length - 1;
            return (
              <Fragment key={crumb.label}>
                <Box component="li" sx={{ minWidth: 0 }}>
                  {crumb.to && !last ? (
                    <Link
                      component={RouterLink}
                      to={crumb.to}
                      sx={{
                        fontSize: 13,
                        color: 'text.secondary',
                        '&:hover': { color: 'text.primary' },
                      }}
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <Box component="span" aria-current="page" sx={{ color: 'text.secondary' }}>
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
    ) : null;

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        // One screen tall (the shell's padding taken off), so a page never ends half way down
        minHeight: { md: SCREEN },
        // A page with a long table is exactly one screen: the table scrolls inside its card
        '&:has(.table-fill, .page-fill)': { height: { md: SCREEN } },
      }}
    >
      {/* One compact block: breadcrumbs, then Back · title · actions on one centred row, then the
          one-sentence subtitle */}
      <Box component="header" sx={{ mb: 2 }}>
        {crumbs}
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            columnGap: 2,
            rowGap: 1.5,
            minHeight: 44,
          }}
        >
          {back && (
            <Tooltip title="Back">
              <IconButton
                component={RouterLink}
                to={back}
                onClick={(event) => {
                  // React Router numbers the entries it has pushed in this tab: above 0 means
                  // there is a page in the app to go back to
                  if ((window.history.state?.idx ?? 0) > 0) {
                    event.preventDefault();
                    navigate(-1);
                  }
                }}
                aria-label="Back"
                sx={{
                  ...glassBead,
                  width: 38,
                  height: 38,
                  flexShrink: 0,
                  borderRadius: '50%',
                  color: 'text.primary',
                  // The arrow nudges back on hover (sideways, 2D)
                  '& svg': { transition: 'transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1)' },
                  '&:hover svg': { transform: 'translateX(-2px)' },
                }}
              >
                <ArrowBackRounded sx={{ fontSize: 19 }} />
              </IconButton>
            </Tooltip>
          )}
          <Typography
            variant="h4"
            component="h1"
            sx={{
              flex: '1 1 260px',
              minWidth: 0,
              overflowWrap: 'anywhere',
              textWrap: 'balance',
              fontSize: { xs: 26, md: 32 },
              fontWeight: 600,
              letterSpacing: '-0.04em',
              lineHeight: 1.15,
            }}
          >
            <RevealText>{title}</RevealText>
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            {actions}
            {showSearch && <SearchPill sx={{ display: { xs: 'none', md: 'flex' } }} />}
          </Box>
        </Box>
        {subtitle && (
          <Typography
            sx={{
              color: 'text.secondary',
              fontSize: 15,
              mt: 0.5,
              pl: { xs: 0, sm: indent },
              maxWidth: 720,
            }}
          >
            {subtitle}
          </Typography>
        )}
      </Box>
      <Box
        sx={{
          maxWidth,
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          '& > *': { flexShrink: 0 },
          // The leftover height goes to the part of the page holding a long table (its rows
          // share it, or it scrolls); short tables and everything else stay as tall as their content
          '& > .table-fill, & > .page-fill, & > :has(.table-fill, .page-fill)': {
            flex: { md: '1 1 0' },
            minHeight: { md: 260 },
            // a grid around the table: its row takes the height, only the table's card stretches
            gridTemplateRows: { md: 'minmax(0, 1fr)' },
          },
          '& > :has(.table-fill, .page-fill) > :has(.table-fill, .page-fill), & > :has(.page-fill) > .page-fill':
            { alignSelf: 'stretch', minHeight: 0 },
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
