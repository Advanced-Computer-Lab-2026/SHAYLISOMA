import MailOutlineRounded from '@mui/icons-material/MailOutlineRounded';
import MarkEmailReadOutlined from '@mui/icons-material/MarkEmailReadOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { Pager } from '../../../components/layout/DenseTable';
import { Panel } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { displayFamily, monoFamily, palette } from '../../../theme/tokens';
import { useFetch } from '../../../hooks/useFetch';
import { FadeIn } from '../../../motion';
import { formatDateTime, formatShortDateTime } from '../../../utils/format';
import { advisorEmailsApi } from '../api';

const PAGE_SIZE = 20; // the API's page size (advisorEmailsApi.list)

// REQ-13: shorten only the display text; the received subject is kept as it is
const displaySubject = (subject) =>
  (subject.replace(/^Advisa:\s*/i, '') || subject).replace(/^you\b/, 'You');

/**
 * REQ-13: the Advisor's received emails, separate from REQ-5 Notifications. A fast mail view:
 * the list on the left and the open email in a reading pane on the right (desktop), so reading
 * the next email is one click and never leaves the page. Phones show the list, then the email.
 * The open email (?email=) and the page (?page=) live in the URL, so Back and refresh keep them.
 * On desktop the newest email opens by default.
 */
export default function InboxView() {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const [searchParams] = useSearchParams();
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const selectedParam = searchParams.get('email');

  const { data, meta, loading, error, reload } = useFetch(
    () => advisorEmailsApi.list(page),
    [page],
  );
  const emails = data ?? [];
  const total = meta?.total ?? 0;
  const openId = selectedParam ?? (isDesktop ? emails[0]?._id : undefined);
  const openIndex = emails.findIndex((email) => email._id === openId);

  // Links keep the page; `email` picks the open one
  const hrefFor = (params) => {
    const next = new URLSearchParams();
    if (params.page > 1) next.set('page', String(params.page));
    if (params.email) next.set('email', params.email);
    const query = next.toString();
    return `/inbox${query ? `?${query}` : ''}`;
  };

  // Phones: one pane at a time. The email view gets a Back arrow to the list.
  const phoneReading = !isDesktop && Boolean(selectedParam);

  return (
    <PageLayout
      title="Inbox"
      breadcrumbs={
        phoneReading
          ? [
              { label: 'Home', to: '/' },
              { label: 'Inbox', to: hrefFor({ page }) },
              { label: 'Email' },
            ]
          : [{ label: 'Home', to: '/' }, { label: 'Inbox' }]
      }
    >
      {error ? (
        <Panel>
          <ErrorState error={error} onRetry={reload} />
        </Panel>
      ) : !loading && emails.length === 0 ? (
        <Panel>
          <EmptyState
            icon={MailOutlineRounded}
            title="No emails yet"
            description="Emails arrive here when a Coordinator adds you to or removes you from the advising system."
          />
        </Panel>
      ) : (
        <Box
          className="page-fill"
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: {
              xs: 'minmax(0, 1fr)',
              md: '360px minmax(0, 1fr)',
              lg: '420px minmax(0, 1fr)',
            },
            gridTemplateRows: { md: 'minmax(0, 1fr)' },
          }}
        >
          {!phoneReading && (
            <EmailList
              emails={emails}
              loading={loading && emails.length === 0}
              total={total}
              page={page}
              openId={openId}
              hrefFor={hrefFor}
            />
          )}
          {(isDesktop || phoneReading) &&
            (openId ? (
              <ReadingPane
                key={openId}
                id={openId}
                newer={
                  openIndex > 0
                    ? hrefFor({ page, email: emails[openIndex - 1]._id })
                    : page > 1
                      ? hrefFor({ page: page - 1 })
                      : null
                }
                older={
                  openIndex >= 0 && openIndex < emails.length - 1
                    ? hrefFor({ page, email: emails[openIndex + 1]._id })
                    : page * PAGE_SIZE < total
                      ? hrefFor({ page: page + 1 })
                      : null
                }
              />
            ) : loading ? (
              <LoadingState variant="details" rows={3} />
            ) : (
              <Panel>
                <EmptyState
                  icon={MarkEmailReadOutlined}
                  title="Pick an email"
                  description="Choose an email from the list to read it here."
                />
              </Panel>
            ))}
        </Box>
      )}
    </PageLayout>
  );
}

function EmailList({ emails, loading, total, page, openId, hrefFor }) {
  const navigate = useNavigate();
  const pages = Math.ceil(total / PAGE_SIZE);
  const first = (page - 1) * PAGE_SIZE + 1;
  return (
    <Panel flush aria-label="Emails" sx={{ minHeight: { xs: 320, md: 0 } }}>
      <Stack
        direction="row"
        sx={{
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 2,
          px: 2.5,
          py: 1.5,
          borderBottom: rowRule,
        }}
      >
        <Typography
          component="h2"
          sx={{
            fontFamily: displayFamily,
            fontSize: 20,
            fontWeight: 600,
            letterSpacing: '-0.03em',
          }}
        >
          {loading ? 'Emails' : `${total} ${total === 1 ? 'email' : 'emails'}`}
        </Typography>
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>Newest first</Typography>
      </Stack>

      <Box
        component="ul"
        sx={{
          listStyle: 'none',
          m: 0,
          p: 1,
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 0.5,
        }}
      >
        {loading
          ? Array.from({ length: 3 }, (_, index) => (
              <Box component="li" key={index} sx={{ px: 1.5, py: 1.25 }}>
                <Skeleton width="70%" height={22} />
                <Skeleton width="40%" height={18} />
              </Box>
            ))
          : emails.map((email) => {
              const open = email._id === openId;
              return (
                <Box
                  component="li"
                  key={email._id}
                  // rows share the list's height, never taller than 84px
                  sx={{ flex: '1 0 auto', maxHeight: 84, display: 'flex' }}
                >
                  <ButtonBase
                    component={RouterLink}
                    to={hrefFor({ page, email: email._id })}
                    aria-current={open ? 'true' : undefined}
                    data-inbox-row
                    sx={{
                      width: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      justifyContent: 'center',
                      gap: 0.25,
                      px: 1.5,
                      py: 1.25,
                      borderRadius: '16px',
                      textAlign: 'left',
                      color: 'text.primary',
                      borderBottom: open ? 'none' : rowRule,
                      transition: 'background-color 150ms',
                      '&:hover': { bgcolor: 'rgba(255,255,255,.7)', textDecoration: 'none' },
                      '&:focus-visible': {
                        outline: '2px solid',
                        outlineColor: 'accent.500',
                        outlineOffset: -2,
                      },
                      // The open email: the ink row
                      ...(open && {
                        bgcolor: palette.ink[900],
                        color: '#FFFFFF',
                        '&:hover': { bgcolor: palette.ink[900] },
                      }),
                    }}
                  >
                    <Typography
                      title={email.subject}
                      sx={{
                        width: '100%',
                        fontSize: 15,
                        fontWeight: 600,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {displaySubject(email.subject)}
                    </Typography>
                    <Typography
                      component="span"
                      sx={{
                        fontSize: 13,
                        color: open ? 'rgba(255,255,255,.72)' : 'text.secondary',
                      }}
                    >
                      Advisa ·{' '}
                      <time dateTime={email.createdAt} title={formatDateTime(email.createdAt)}>
                        {formatShortDateTime(email.createdAt)}
                      </time>
                    </Typography>
                  </ButtonBase>
                </Box>
              );
            })}
      </Box>

      {!loading && emails.length > 0 && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
            px: 2.5,
            py: 1,
            borderTop: rowRule,
            fontSize: 14,
            color: 'text.secondary',
          }}
        >
          <span>
            Showing {first}–{first + emails.length - 1} of {total}
          </span>
          {/* The page lives in the URL */}
          {pages > 1 && (
            <Pager
              page={page}
              pages={pages}
              onChange={(next) => navigate(hrefFor({ page: next }))}
            />
          )}
        </Box>
      )}
    </Panel>
  );
}

function ReadingPane({ id, newer, older }) {
  const { data, loading, error, reload } = useFetch(() => advisorEmailsApi.getById(id), [id]);

  if (loading && !data) return <LoadingState variant="details" rows={3} />;
  if (error)
    return (
      <Panel>
        <ErrorState error={error} onRetry={reload} />
      </Panel>
    );

  // REQ-13: plain-text rendering keeps received content safe without inserting raw HTML
  return (
    <FadeIn sx={{ minHeight: 0, display: 'flex' }}>
      <Panel
        component="article"
        aria-labelledby="email-subject"
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          p: { xs: 2.5, sm: '26px 30px' },
        }}
      >
        <Typography sx={{ fontSize: 13, color: 'text.secondary', overflowWrap: 'anywhere' }}>
          From{' '}
          <Box component="b" sx={{ color: 'text.primary', fontWeight: 600 }}>
            Advisa
          </Box>{' '}
          · to{' '}
          <Box component="span" sx={{ fontFamily: monoFamily }}>
            {data.recipientEmail}
          </Box>{' '}
          · <time dateTime={data.createdAt}>{formatDateTime(data.createdAt)}</time>
        </Typography>
        <Typography
          id="email-subject"
          component="h2"
          sx={{
            fontFamily: displayFamily,
            fontWeight: 600,
            fontSize: { xs: 22, sm: 28 },
            letterSpacing: '-0.03em',
            lineHeight: 1.2,
            mt: 1.25,
            mb: 2,
            overflowWrap: 'anywhere',
            textWrap: 'balance',
          }}
        >
          {data.subject}
        </Typography>
        <Stack spacing={1.75} sx={{ flex: 1, minHeight: 0, overflowY: 'auto', maxWidth: 740 }}>
          {data.text.split(/\r?\n[\t ]*\r?\n/).map((paragraph, index) => (
            <Typography
              key={index}
              component="p"
              sx={{
                fontSize: 15,
                lineHeight: 1.7,
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
              }}
            >
              {paragraph}
            </Typography>
          ))}
        </Stack>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
            flexWrap: 'wrap',
            mt: 2,
            pt: 1.5,
            borderTop: rowRule,
          }}
        >
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            Also sent to your GUC email
          </Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              size="small"
              variant="outlined"
              component={newer ? RouterLink : 'button'}
              to={newer ?? undefined}
              disabled={!newer}
            >
              ‹ Newer
            </Button>
            <Button
              size="small"
              variant="outlined"
              component={older ? RouterLink : 'button'}
              to={older ?? undefined}
              disabled={!older}
            >
              Older ›
            </Button>
          </Box>
        </Box>
      </Panel>
    </FadeIn>
  );
}
