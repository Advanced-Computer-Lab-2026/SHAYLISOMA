import { useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import StatusChip from '../../../components/common/StatusChip';
import { InkPanel } from '../../../components/layout/surfaces';
import { displayFamily, monoFamily, palette } from '../../../theme/tokens';
import { advisorsApi } from '../api';

const muted = 'var(--advisa-ink-card-muted, rgba(255,255,255,.72))';
const SHOWN_STUDENTS = 6;
const studentCount = (count) => `${count} advising ${count === 1 ? 'student' : 'students'}`;

/**
 * REQ-12, REQ-13: the removal confirmation as the page's black card (docs/approved-designs/Advisors).
 * `advisor` is the looked-up advisor (with `assignedStudents`); `statusById` maps a student id
 * to their workflow status when it is known.
 * Same API call and messages as RemoveAdvisorDialog; the outcome shows once, in the page banner.
 */
export default function RemoveAdvisorCard({ advisor, statusById, onCancel, onRemoved, onGone }) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const savingRef = useRef(false);
  const isMember = advisor?.advisorProfile?.isInAdvisingSystem === true;
  const students = advisor?.assignedStudents ?? [];
  const more = students.length - SHOWN_STUDENTS;

  async function remove() {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setMessage('');
    try {
      const result = await advisorsApi.remove(advisor._id);
      const unassigned = students.length;
      onRemoved(
        unassigned
          ? `${result.message} ${studentCount(unassigned)} ${unassigned === 1 ? 'is' : 'are'} now unassigned: assign ${unassigned === 1 ? 'a' : 'them a'} new advisor from Students.`
          : result.message,
      );
    } catch (error) {
      setMessage(error.message);
      if (error.status === 409 || error.status === 404) onGone?.(error.message);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <InkPanel aria-label="Remove advisor" sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Typography sx={{ fontSize: 13, color: muted }}>Remove from the advising system?</Typography>
      <Box>
        <Typography
          sx={{
            fontFamily: displayFamily,
            fontWeight: 700,
            fontSize: 26,
            letterSpacing: '-0.03em',
          }}
        >
          {advisor.fullName}
        </Typography>
        <Typography sx={{ fontFamily: monoFamily, fontSize: 13, color: muted }}>
          {advisor.email}
        </Typography>
      </Box>
      {message && (
        <Box
          role="alert"
          sx={{
            borderRadius: '14px',
            bgcolor: 'rgba(10,132,255,.3)',
            color: 'var(--advisa-ink-card-error, #FFB3BC)',
            p: '10px 12px',
            fontSize: 13,
          }}
        >
          {message}
        </Box>
      )}
      {!isMember ? (
        <Typography sx={{ fontSize: 13, color: muted }}>
          This advisor is not in the advising system.
        </Typography>
      ) : (
        <>
          <Box
            sx={{
              borderRadius: '14px',
              bgcolor: 'rgba(125,92,246,.16)',
              color: 'var(--advisa-ink-card-accent, ' + palette.ember[300] + ')',
              p: '10px 12px',
              fontSize: 13,
            }}
          >
            {students.length ? (
              <>
                <b>{studentCount(students.length)} will become unassigned.</b> Their advising
                history is kept.
              </>
            ) : (
              'No advising students are assigned to this advisor.'
            )}
          </Box>
          {students.slice(0, SHOWN_STUDENTS).map((student) => (
            <Box
              key={student._id}
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1.5,
                py: 0.75,
                fontSize: 14,
                borderTop: '1px solid var(--advisa-ink-card-rule, rgba(255,255,255,.12))',
              }}
            >
              <Box component="span" sx={{ minWidth: 0 }}>
                {student.fullName}{' '}
                {student.studentId && (
                  <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 12, color: muted }}>
                    {student.studentId}
                  </Box>
                )}
              </Box>
              {statusById?.get(student._id) && (
                <StatusChip status={statusById.get(student._id)} size="small" />
              )}
            </Box>
          ))}
          {more > 0 && <Typography sx={{ fontSize: 13, color: muted }}>and {more} more</Typography>}
        </>
      )}
      <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
        <Button
          onClick={onCancel}
          disabled={saving}
          sx={{
            flex: 1,
            bgcolor: 'var(--advisa-ink-card-tint, rgba(255,255,255,.16))',
            color: 'var(--advisa-ink-card-fg, #FFFFFF)',
            '&:hover': { bgcolor: 'var(--advisa-ink-card-tint, rgba(255,255,255,.24))' },
          }}
        >
          {isMember ? 'Cancel' : 'Close'}
        </Button>
        {isMember && (
          <Button
            variant="contained"
            color="error"
            loading={saving}
            onClick={remove}
            sx={{ flex: 1.4 }}
          >
            Remove advisor
          </Button>
        )}
      </Box>
    </InkPanel>
  );
}
