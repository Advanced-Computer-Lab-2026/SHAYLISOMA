import { useId, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Popover from '@mui/material/Popover';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import { schedulingStatusLabel, studentScheduleDetails } from '../../scheduleStudent';
import ErrorState from '../../../../components/common/ErrorState';
import StatusChip from '../../../../components/common/StatusChip';
import { rowRule } from '../../../../components/layout/surfaceTokens';
import { useFetch } from '../../../../hooks/useFetch';
import { advisorStudentsApi } from '../../../advisorStudents/api';

// REQ-58: fetch every page of the assigned roster before filtering it locally.
async function loadRoster(advisor, priorityStatuses) {
  const limit = 100;
  const sort = priorityStatuses ? undefined : 'fullName';
  const first = await advisorStudentsApi.list({ advisor, limit, sort, page: 1 });
  const pages = Math.ceil((first.meta?.total ?? first.data.length) / (first.meta?.limit ?? limit));
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, index) =>
      advisorStudentsApi.list({ advisor, limit, sort, page: index + 2 }),
    ),
  );
  const students = [...first.data, ...rest.flatMap(({ data }) => data)];
  if (priorityStatuses) {
    const rank = (student) => {
      const index = priorityStatuses.indexOf(student.studentProfile?.workflowStatus);
      return index < 0 ? priorityStatuses.length : index;
    };
    students.sort((a, b) => rank(a) - rank(b));
  }
  return { data: students };
}

export default function AssignedStudentPicker({
  advisorId,
  title,
  currentId,
  anchor,
  priorityStatuses,
  onClose,
  onSelect,
  onOpenQueue,
}) {
  const [input, setInput] = useState('');
  const titleId = useId();
  const field = useRef(null);
  const list = useRef(null);
  const { data, loading, error, reload } = useFetch(
    () => loadRoster(advisorId, priorityStatuses),
    [advisorId, priorityStatuses],
  );
  const search = input.trim().toLowerCase();
  const results = (data ?? []).filter(
    (student) =>
      student.fullName?.toLowerCase().includes(search) ||
      student.studentProfile?.studentId?.toLowerCase().includes(search),
  );
  const updateSearch = (value) => {
    setInput(value);
    list.current?.scrollTo(0, 0);
  };
  const navigateResults = (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const buttons = Array.from(list.current?.querySelectorAll('li button') ?? []);
    if (!buttons.length) return;
    const index = buttons.indexOf(event.target);
    if (index < 0 && event.target !== field.current) return;
    event.preventDefault();
    if (event.key === 'ArrowUp' && index === 0) field.current?.focus();
    else {
      const next =
        index < 0
          ? event.key === 'ArrowDown'
            ? 0
            : buttons.length - 1
          : Math.min(buttons.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1));
      buttons[next]?.focus();
    }
  };
  const content = (
    <>
      <DialogTitle id={titleId}>{title}</DialogTitle>
      <Box
        onKeyDown={navigateResults}
        sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}
      >
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 1,
            px: 3,
            pb: 1.5,
            pt: 0.75,
            alignItems: 'center',
          }}
        >
          <TextField
            inputRef={field}
            size="small"
            label="Student name or ID"
            placeholder="Search by student name or ID..."
            value={input}
            onChange={(event) => updateSearch(event.target.value)}
            sx={{ flex: '1 1 195px', minWidth: 0 }}
          />
          {input && (
            <Button
              onClick={() => {
                updateSearch('');
                field.current?.focus();
              }}
            >
              Clear search
            </Button>
          )}
        </Box>
        <DialogContent ref={list} sx={{ minHeight: 0 }}>
          {loading ? (
            <Typography role="status" variant="body2">
              Loading assigned students...
            </Typography>
          ) : error ? (
            <>
              <ErrorState error={error} onRetry={reload} />
              {onOpenQueue && <Button onClick={onOpenQueue}>Open advising students</Button>}
            </>
          ) : results.length ? (
            <Box
              component="ul"
              aria-label="Matching students"
              sx={{ m: 0, p: 0, listStyle: 'none' }}
            >
              {results.map((student) => {
                const status = student.studentProfile?.workflowStatus ?? 'NOT_STARTED';
                return (
                  <Box component="li" key={student._id} sx={{ borderTop: rowRule, py: 0.5 }}>
                    <Button
                      color="inherit"
                      fullWidth
                      onClick={() => onSelect(student)}
                      aria-current={student._id === currentId ? 'true' : undefined}
                      sx={{
                        justifyContent: 'space-between',
                        textAlign: 'left',
                        whiteSpace: 'normal',
                        gap: 0.75,
                        flexWrap: 'wrap',
                        px: 1,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      <Box component="span">
                        <Typography component="span" sx={{ display: 'block', fontWeight: 600 }}>
                          {student.fullName}
                        </Typography>
                        <Typography variant="mono" sx={{ color: 'text.secondary' }}>
                          {studentScheduleDetails(student)}
                        </Typography>
                      </Box>
                      <StatusChip
                        status={status}
                        label={schedulingStatusLabel(status)}
                        size="small"
                        sx={{ whiteSpace: 'normal', height: 'auto', py: 0.5 }}
                      />
                    </Button>
                  </Box>
                );
              })}
            </Box>
          ) : (
            <Typography role="status" variant="body2" sx={{ py: 1 }}>
              {search ? 'No students found' : 'No students are assigned to you.'}
            </Typography>
          )}
        </DialogContent>
      </Box>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </>
  );

  if (anchor) {
    const trigger = anchor.getBoundingClientRect();
    const rail = anchor.closest('aside')?.getBoundingClientRect() ?? trigger;
    return (
      <Popover
        open
        onClose={onClose}
        anchorReference="anchorPosition"
        anchorPosition={{ top: trigger.top, left: rail.right + 12 }}
        slotProps={{
          transition: { onEntered: () => field.current?.focus() },
          paper: {
            role: 'dialog',
            'aria-modal': true,
            'aria-labelledby': titleId,
            sx: {
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              width: 'min(470px, calc(100vw - 32px))',
              maxHeight: 'min(540px, calc(100dvh - 32px))',
            },
          },
        }}
      >
        {content}
      </Popover>
    );
  }

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby={titleId}
      slotProps={{
        transition: { onEntered: () => field.current?.focus() },
        paper: { sx: { overflow: 'hidden' } },
      }}
    >
      {content}
    </Dialog>
  );
}
