import CalendarTodayRounded from '@mui/icons-material/CalendarTodayRounded';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router-dom';
import StatusChip from '../../../components/common/StatusChip';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { labelFor } from '../../../constants/labels';
import { formatDateTime, formatShortDateTime } from '../../../utils/format';
import { meetingLine, slotName } from '../slotLabels';

function describeSlot(slot) {
  return slot && [slotName(slot), ...(slot.meetings ?? []).map(meetingLine)].join(' · ');
}

export default function SlotChangeReviewHeader({
  headingId,
  title,
  badge,
  course,
  request,
  detailsPath,
  children,
}) {
  const studentId = request.student?.studentProfile?.studentId;
  const term = request.term
    ? [labelFor(request.term.season), request.term.academicYear].filter(Boolean).join(' ')
    : '';
  const summary = [studentId, course?.code, term].filter(Boolean).join(' · ');
  const details = [
    ['Student ID', studentId],
    ['Course', [course?.code, course?.name].filter(Boolean).join(' · ')],
    ['Term', term],
    ['Status', labelFor(request.status)],
    ['Submitted (Cairo)', formatDateTime(request.createdAt)],
    ['Original group', describeSlot(request.originalSlot)],
    ['Approved group', describeSlot(request.replacementSlot)],
    ['Responded by', request.respondedBy?.fullName],
    ['Responded (Cairo)', request.respondedAt && formatDateTime(request.respondedAt)],
  ];

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 1.5,
        p: 2,
        borderBottom: rowRule,
      }}
    >
      {badge && (
        <Box
          aria-hidden
          sx={{
            width: 36,
            height: 36,
            flexShrink: 0,
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            bgcolor: 'ember.100',
            color: 'ember.700',
            fontWeight: 600,
          }}
        >
          {badge}
        </Box>
      )}
      <Box sx={{ flex: '1 1 190px', minWidth: 0 }}>
        <Typography id={headingId} component="h2" variant="h6" sx={{ overflowWrap: 'anywhere' }}>
          {title}
        </Typography>
        {summary && (
          <Typography variant="body2" sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>
            {summary}
          </Typography>
        )}
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        <StatusChip status={request.status} size="small" />
        <Typography
          variant="body2"
          sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: 'text.secondary' }}
        >
          <CalendarTodayRounded fontSize="inherit" />
          {detailsPath
            ? formatShortDateTime(request.createdAt)
            : `${formatDateTime(request.createdAt)} (Cairo)`}
        </Typography>
        {detailsPath && (
          <Tooltip
            describeChild
            title={
              <Box sx={{ display: 'grid', gap: 0.5, overflowWrap: 'anywhere' }}>
                <strong>{title}</strong>
                {details.map(
                  ([label, value]) =>
                    value && (
                      <span key={label}>
                        {label}: {value}
                      </span>
                    ),
                )}
              </Box>
            }
          >
            <IconButton
              size="small"
              aria-label="Full request details"
              component={RouterLink}
              to={detailsPath}
            >
              <InfoOutlined fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
        {children}
      </Box>
    </Box>
  );
}
