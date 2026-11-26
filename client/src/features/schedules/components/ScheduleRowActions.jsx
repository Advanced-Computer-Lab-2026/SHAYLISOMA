import MoreHorizRounded from '@mui/icons-material/MoreHorizRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ADVISING_WORKFLOW_STATUSES as S, STUDENT_TYPES } from '../../../constants/enums';
import ReopenScheduleDialog from './ReopenScheduleDialog';

const view = (id) => `/student-schedules/${id}`;
const builder = (id) => `/advising-schedules/${id}`;

/**
 * The Coordinator's next step for one student, from the student's real workflow status: one main
 * action, the rest in a compact menu. Every action opens an existing screen or calls an existing
 * endpoint, and the server still enforces validation, pending requests, approval and payment:
 *   - no draft → Build schedule (the builder creates the draft on arrival, REQ-62)
 *   - Draft / Reopened → Continue editing (REQ-71–79)
 *   - Ready for Student Review / Ready to Process / Deferred → Review and process: the student's
 *     schedule page shows the checks and offers Process only when allowed (REQ-80, REQ-81)
 *   - Change Request Pending → Decide the change request (REQ-46/47) before processing
 *   - Processed → View, and Reopen with a required reason (REQ-82)
 */
function actionsFor(student) {
  const id = student._id;
  const status = student.studentProfile?.workflowStatus;
  if (student.studentProfile?.studentType !== STUDENT_TYPES.ADVISING) {
    // Normal Students follow a published template (REQ-30), assigned from Schedule templates
    return { primary: { label: 'View schedule', to: view(id) }, more: [] };
  }
  const viewItem = { label: 'View weekly schedule', to: view(id) };
  const builderItem = { label: 'Open schedule builder', to: builder(id) };
  switch (status) {
    case S.DRAFT:
    case S.REOPENED:
      return { primary: { label: 'Continue editing', to: builder(id) }, more: [viewItem] };
    case S.READY_FOR_STUDENT_REVIEW:
    case S.READY_TO_PROCESS:
    case S.DEFERRED_TO_NEXT_INSTALLMENT:
      return { primary: { label: 'Review and process', to: view(id) }, more: [builderItem] };
    case S.CHANGE_REQUEST_PENDING:
      return {
        primary: { label: 'Decide change request', to: '/advising-slot-change-requests' },
        more: [builderItem, viewItem],
      };
    case S.PENDING_APPROVAL:
    case S.AWAITING_PAYMENT_CHOICE:
      // processing waits for an approval or the student's payment choice; the page says which
      return { primary: { label: 'View schedule', to: view(id) }, more: [builderItem] };
    case S.PROCESSED:
      return {
        primary: { label: 'View schedule', to: view(id) },
        more: [{ label: 'Reopen schedule…', reopen: true }],
      };
    default:
      // Not Started (or no status yet): nothing is built, so building is the next step
      return {
        primary: { label: 'Build schedule', to: `${builder(id)}?start=1` },
        more: [viewItem],
      };
  }
}

export default function ScheduleRowActions({ student, onChanged }) {
  const navigate = useNavigate();
  const [anchor, setAnchor] = useState(null);
  const [reopening, setReopening] = useState(false);
  const { primary, more } = actionsFor(student);
  const name = student.fullName ?? 'this student';
  // a click inside the row must not also open the row
  const stop = (event) => event.stopPropagation();

  function choose(item) {
    setAnchor(null);
    if (item.reopen) setReopening(true);
    else navigate(item.to);
  }

  return (
    <Box
      onClick={stop}
      onKeyDown={stop}
      sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, justifyContent: 'flex-end' }}
    >
      <Button
        variant="outlined"
        size="small"
        onClick={() => navigate(primary.to)}
        sx={{ whiteSpace: 'nowrap' }}
      >
        {primary.label}
      </Button>
      {more.length > 0 ? (
        <IconButton
          size="small"
          aria-label={`More schedule actions for ${name}`}
          aria-haspopup="menu"
          aria-expanded={anchor ? 'true' : undefined}
          onClick={(event) => setAnchor(event.currentTarget)}
        >
          <MoreHorizRounded fontSize="small" />
        </IconButton>
      ) : (
        // keeps the main buttons aligned down the column
        <Box aria-hidden sx={{ width: 34, flexShrink: 0 }} />
      )}
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        {more.map((item) => (
          <MenuItem key={item.label} onClick={() => choose(item)}>
            {item.label}
          </MenuItem>
        ))}
      </Menu>
      {/* REQ-82: the version is read when the dialog submits */}
      <ReopenScheduleDialog
        open={reopening}
        studentId={student._id}
        name={student.fullName}
        onClose={() => setReopening(false)}
        onDone={() => {
          setReopening(false);
          onChanged?.();
        }}
      />
    </Box>
  );
}
