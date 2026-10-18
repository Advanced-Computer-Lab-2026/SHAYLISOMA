import MailOutlineRounded from '@mui/icons-material/MailOutlineRounded';
import MarkEmailReadOutlined from '@mui/icons-material/MarkEmailReadOutlined';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Card from '@mui/material/Card';
import Pagination from '@mui/material/Pagination';
import PaginationItem from '@mui/material/PaginationItem';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { Panel } from '../../../components/layout/surfaces';
import { displayFamily, gradient } from '../../../theme/tokens';
import { useFetch } from '../../../hooks/useFetch';
import { FadeIn } from '../../../motion';
import { formatDateTime, formatShortDateTime } from '../../../utils/format';
import { advisorEmailsApi } from '../api';

const PAGE_SIZE = 20; // the API's page size (advisorEmailsApi.list)

// REQ-13: shorten only the display text; the received subject is kept as it is
const displaySubject = (subject) =>
  (subject.replace(/^Advisa:\s*/i, '') || subject).replace(/^you\b/, 'You');

// The sender's avatar: a flat ink disc with the initial
function SenderAvatar({ size = 32 }) {
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: '50%',
        display: 'grid',
        placeItems: 'center',
        bgcolor: 'grey.900',
        color: '#FFFFFF',
        fontSize: size * 0.4,
        fontWeight: 600,
      }}
    >
      A
    </Box>
  );
}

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
      subtitle="Emails about your advising system membership. Pick one to read it."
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
        <Card>
          <ErrorState error={error} onRetry={reload} />
        </Card>
      ) : !loading && emails.length === 0 ? (
        <Card>
          <EmptyState
            icon={MailOutlineRounded}
            title="No emails yet"
            description="Emails arrive here when a Coordinator adds you to or removes you from the advising system."
          />
        </Card>
      ) : (
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            alignItems: 'start',
            gridTemplateColumns: {
              xs: 'minmax(0, 1fr)',
              md: '340px minmax(0, 1fr)',
              lg: '380px minmax(0, 1fr)',
            },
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
              <ReadingPane key={openId} id={openId} />
            ) : loading ? (
              <LoadingState variant="details" rows={3} />
            ) : (
              <Card>
                <EmptyState
                  icon={MarkEmailReadOutlined}
                  title="Pick an email"
                  description="Choose an email from the list to read it here."
                />
              </Card>
            ))}
        </Box>
      )}
    </PageLayout>
  );
}

function EmailList({ emails, loading, total, page, openId, hrefFor }) {
  const pages = Math.ceil(total / PAGE_SIZE);
  return (
    <Panel flush aria-label="Emails">
      <Stack
        direction="row"
        sx={{
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 2,
          px: 2.5,
          py: 1.5,
          borderBottom: '1px solid rgba(17,17,17,.06)',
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
          display: 'grid',
          // minmax(0, …): long subjects truncate instead of widening the list
          gridTemplateColumns: 'minmax(0, 1fr)',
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
                <Box component="li" key={email._id}>
                  <ButtonBase
                    component={RouterLink}
                    to={hrefFor({ page, email: email._id })}
                    aria-current={open ? 'true' : undefined}
                    data-inbox-row
                    sx={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-start',
                      gap: 1.5,
                      px: 1.5,
                      py: 1.25,
                      borderRadius: '14px',
                      textAlign: 'left',
                      color: 'text.primary',
                      border: '1px solid transparent',
                      transition: 'background-color 150ms, border-color 150ms',
                      '&:hover': { bgcolor: 'rgba(255,255,255,.7)', textDecoration: 'none' },
                      '&:focus-visible': {
                        outline: '2px solid',
                        outlineColor: 'accent.500',
                        outlineOffset: -2,
                      },
                      // The open email: a red wash, like a selected table row
                      ...(open && {
                        bgcolor: 'rgba(226,0,26,.06)',
                        borderColor: 'rgba(226,0,26,.14)',
                        '&:hover': { bgcolor: 'rgba(226,0,26,.08)' },
                      }),
                    }}
                  >
                    <SenderAvatar />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Stack
                        direction="row"
                        sx={{ alignItems: 'baseline', justifyContent: 'space-between', gap: 1 }}
                      >
                        <Typography
                          component="span"
                          sx={{ fontSize: 13, fontWeight: 600, color: 'text.secondary' }}
                        >
                          Advisa
                        </Typography>
                        <Typography
                          component="time"
                          dateTime={email.createdAt}
                          title={formatDateTime(email.createdAt)}
                          variant="mono"
                          sx={{ fontSize: 12, color: 'text.secondary', flexShrink: 0 }}
                        >
                          {formatShortDateTime(email.createdAt)}
                        </Typography>
                      </Stack>
                      <Typography
                        title={email.subject}
                        sx={{
                          fontSize: 15,
                          fontWeight: open ? 600 : 500,
                          color: open ? 'accent.700' : 'text.primary',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {displaySubject(email.subject)}
                      </Typography>
                    </Box>
                  </ButtonBase>
                </Box>
              );
            })}
      </Box>

      {pages > 1 && (
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'center',
            px: 1.5,
            py: 1.25,
            borderTop: '1px solid rgba(17,17,17,.06)',
          }}
        >
          {/* The page lives in the URL: every page button is a link */}
          <Pagination
            count={pages}
            page={page}
            size="small"
            siblingCount={0}
            aria-label="Email pages"
            renderItem={(item) => (
              <PaginationItem
                component={RouterLink}
                to={hrefFor({ page: item.page ?? page })}
                {...item}
              />
            )}
          />
        </Box>
      )}
    </Panel>
  );
}

function ReadingPane({ id }) {
  const { data, loading, error, reload } = useFetch(() => advisorEmailsApi.getById(id), [id]);

  if (loading && !data) return <LoadingState variant="details" rows={3} />;
  if (error)
    return (
      <Card>
        <ErrorState error={error} onRetry={reload} />
      </Card>
    );

  // REQ-13: plain-text rendering keeps received content safe without inserting raw HTML
  return (
    <FadeIn>
      <Panel flush component="article" aria-labelledby="email-subject">
        <Box sx={{ bgcolor: 'grey.900', color: '#FFFFFF', p: { xs: 2.5, sm: '22px 26px' } }}>
          <Typography
            id="email-subject"
            component="h2"
            sx={{
              fontFamily: displayFamily,
              fontWeight: 600,
              fontSize: 24,
              letterSpacing: '-0.03em',
              lineHeight: 1.25,
              overflowWrap: 'anywhere',
              textWrap: 'balance',
            }}
          >
            {data.subject}
          </Typography>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, mt: 2 }}>
            <Box
              aria-hidden
              sx={{
                width: 36,
                height: 36,
                flexShrink: 0,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                background: gradient.progress,
                fontWeight: 700,
                fontSize: 14,
              }}
            >
              A
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontSize: 15, fontWeight: 600 }}>Advisa</Typography>
              <Typography sx={{ fontSize: 13, color: '#A6A6A6', overflowWrap: 'anywhere' }}>
                To{' '}
                <Typography
                  component="span"
                  variant="mono"
                  sx={{ fontSize: 13, color: 'ember.500' }}
                >
                  {data.recipientEmail}
                </Typography>
              </Typography>
              {/* Phones: the date goes under the recipient instead of squeezing it */}
              <Typography
                component="time"
                dateTime={data.createdAt}
                variant="mono"
                sx={{ display: { xs: 'block', sm: 'none' }, fontSize: 13, color: '#A6A6A6' }}
              >
                {formatDateTime(data.createdAt)}
              </Typography>
            </Box>
            <Typography
              component="time"
              dateTime={data.createdAt}
              variant="mono"
              sx={{
                display: { xs: 'none', sm: 'block' },
                fontSize: 13,
                color: '#A6A6A6',
                flexShrink: 0,
              }}
            >
              {formatDateTime(data.createdAt)}
            </Typography>
          </Stack>
        </Box>
        <Stack spacing={1.75} sx={{ p: { xs: 2.5, sm: '22px 26px' }, maxWidth: 740 }}>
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
      </Panel>
    </FadeIn>
  );
}
