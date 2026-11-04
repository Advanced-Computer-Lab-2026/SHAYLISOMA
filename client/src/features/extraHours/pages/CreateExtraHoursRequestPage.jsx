import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import PageLayout from '../../../components/layout/PageLayout';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import ExtraHoursRequestForm from '../components/ExtraHoursRequestForm';
import { extraHoursApi } from '../api';

// REQ-83
export default function CreateExtraHoursRequestPage() {
  const [studentId, setStudentId] = useState('');
  const [lookup, setLookup] = useState('');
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
    const valid = /^\d{2}-\d{4,5}$/.test(studentId.trim());
    setFieldError(valid ? '' : 'Use a GUC student ID such as 64-12345');
    if (valid) {
      setLookup(studentId.trim());
      if (lookup === studentId.trim()) reload();
    }
  }
  return (
    <PageLayout
      title="Request extra credit hours"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Request extra credit hours' }]}
      actions={
        <Button component={RouterLink} to="/" variant="outlined">
          Back to Home
        </Button>
      }
    >
      <Stack spacing={2}>
        <Box
          component="form"
          onSubmit={load}
          sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}
          noValidate
        >
          <TextField
            label="Student ID"
            value={studentId}
            error={Boolean(fieldError)}
            helperText={fieldError}
            onChange={(event) => setStudentId(event.target.value)}
          />
          <Button type="submit" variant="outlined" loading={Boolean(lookup) && loading}>
            Load student
          </Button>
        </Box>
        {lookup &&
          (loading ? (
            <LoadingState variant="details" />
          ) : error ? (
            <ErrorState error={error} onRetry={reload} />
          ) : (
            data && (
              <ExtraHoursRequestForm key={`${lookup}-${data.scheduleVersion}`} options={data} />
            )
          ))}
      </Stack>
    </PageLayout>
  );
}
