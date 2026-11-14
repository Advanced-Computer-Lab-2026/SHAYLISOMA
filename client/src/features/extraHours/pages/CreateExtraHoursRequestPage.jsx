import { useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { displayFamily, gradient, monoFamily, palette } from '../../../theme/tokens';
import { initials } from '../../../utils/format';
import ExtraHoursRequestForm from '../components/ExtraHoursRequestForm';
import { extraHoursApi } from '../api';

const STUDENT_ID = /^\d{2}-\d{4,5}$/;

// REQ-83: step 1 picks the student by GUC ID (a student's details page links here with
// ?studentId=), steps 2–3 and the cost card come from the form.
export default function CreateExtraHoursRequestPage() {
  const [searchParams] = useSearchParams();
  const linked = (searchParams.get('studentId') ?? '').trim();
  const [studentId, setStudentId] = useState(linked);
  const [lookup, setLookup] = useState(STUDENT_ID.test(linked) ? linked : '');
  const [editing, setEditing] = useState(!STUDENT_ID.test(linked));
  const [fieldError, setFieldError] = useState('');
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(async () => {
    if (!lookup) return { data: null };
    try {
      return await extraHoursApi.options(lookup);
    } catch (error) {
      toast.error(error);
      throw error;
    }
  }, [lookup]);

  function load(event) {
    event.preventDefault();
    const valid = STUDENT_ID.test(studentId.trim());
    setFieldError(valid ? '' : 'Use a GUC student ID such as 64-12345');
    if (valid) {
      setLookup(studentId.trim());
      setEditing(false);
      if (lookup === studentId.trim()) reload();
    }
  }

  const options = lookup && !loading && !error ? data : null;

  // Step 1: the loaded student as a tile with "Change", or the ID field
  const who =
    options && !editing ? (
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          flexWrap: 'wrap',
          px: 1.75,
          py: 1.25,
          borderRadius: '16px',
          border: `1.5px solid ${palette.ink[900]}`,
          bgcolor: '#FFFFFF',
        }}
      >
        <Box
          aria-hidden
          sx={{
            width: 40,
            height: 40,
            flexShrink: 0,
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            background: gradient.progress,
            color: '#FFFFFF',
            fontFamily: displayFamily,
            fontWeight: 700,
            fontSize: 15,
          }}
        >
          {initials(options.student.fullName)}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box sx={{ fontWeight: 600 }}>{options.student.fullName}</Box>
          <Box sx={{ fontFamily: monoFamily, fontSize: 13, color: 'text.secondary' }}>
            {options.student.studentId} · {labelFor(options.term?.season)}{' '}
            {options.term?.academicYear}
          </Box>
        </Box>
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
          Allowed {options.standardAllowance ?? '—'} · draft uses {options.scheduledHours}
        </Typography>
        <Link
          component="button"
          type="button"
          onClick={() => setEditing(true)}
          sx={{ fontWeight: 600, fontSize: 14 }}
        >
          Change
        </Link>
      </Box>
    ) : (
      <Box>
        <Box
          component="form"
          onSubmit={load}
          sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'flex-start' }}
          noValidate
        >
          <TextField
            size="small"
            label="Student ID"
            value={studentId}
            error={Boolean(fieldError)}
            helperText={fieldError}
            onChange={(event) => setStudentId(event.target.value)}
          />
          <Button type="submit" variant="outlined" loading={Boolean(lookup) && loading}>
            Load student
          </Button>
          {options && (
            <Button type="button" variant="text" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          )}
        </Box>
        {lookup && loading && <LoadingState variant="details" rows={2} />}
        {lookup && error && <ErrorState error={error} onRetry={reload} sx={{ py: 2 }} />}
      </Box>
    );

  return (
    <PageLayout
      title="Request extra hours"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Request extra hours' }]}
      actions={
        <Button component={RouterLink} to="/extra-hours-history" variant="outlined">
          Past requests
        </Button>
      }
    >
      {/* The form (its state) starts over for every student and every new draft version */}
      <ExtraHoursRequestForm
        key={options ? `${lookup}-${options.scheduleVersion}` : 'none'}
        options={options}
        who={who}
      />
    </PageLayout>
  );
}
