import { useState } from 'react';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { offeringDuplicationApi } from '../api';

const termName = (term) =>
  `${term.season[0]}${term.season.slice(1).toLowerCase()} ${term.academicYear}`;
const meetingText = (meeting) =>
  `${meeting.day} ${meeting.startTime}–${meeting.endTime}${
    meeting.room ? ` · ${meeting.room}` : ''
  }`;

// REQ-24
export default function OfferingDuplicationPage() {
  const [sourceTermId, setSourceTermId] = useState('');
  const [targetTermId, setTargetTermId] = useState('');
  const [result, setResult] = useState(null);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const { data: terms, loading, error, reload } = useFetch(
    () => offeringDuplicationApi.terms(),
    [],
  );
  const toast = useToast();

  async function submit() {
    setIsDuplicating(true);
    setResult(null);
    try {
      const response = await offeringDuplicationApi.duplicate({ sourceTermId, targetTermId });
      setResult(response.data);
      toast.success(response.message);
    } catch (requestError) {
      toast.error(requestError);
    } finally {
      setIsDuplicating(false);
    }
  }

  return (
    <PageLayout
      title="Duplicate course offerings"
      subtitle="Copy a previous term’s offerings into a target term as unpublished drafts."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Duplicate offerings' }]}
    >
      {loading ? (
        <LoadingState variant="details" rows={3} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !terms?.length ? (
        <EmptyState
          title="No academic terms yet"
          description="Create academic terms before duplicating course offerings."
        />
      ) : (
        <Stack spacing={2}>
          <Card sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack spacing={2}>
              <Typography variant="h6">Choose terms</Typography>
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
                <FormControl fullWidth>
                  <InputLabel id="source-term-label">Source term</InputLabel>
                  <Select
                    labelId="source-term-label"
                    label="Source term"
                    value={sourceTermId}
                    onChange={(event) => {
                      setSourceTermId(event.target.value);
                      setResult(null);
                    }}
                  >
                    {(terms ?? []).map((term) => (
                      <MenuItem key={term._id} value={term._id}>
                        {termName(term)}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <FormControl fullWidth>
                  <InputLabel id="target-term-label">Target term</InputLabel>
                  <Select
                    labelId="target-term-label"
                    label="Target term"
                    value={targetTermId}
                    onChange={(event) => {
                      setTargetTermId(event.target.value);
                      setResult(null);
                    }}
                  >
                    {(terms ?? []).map((term) => (
                      <MenuItem key={term._id} value={term._id}>
                        {termName(term)}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Stack>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                The source must be earlier than the target. Existing offerings in the target are
                skipped. Copies start unpublished with no assigned students.
              </Typography>
              <Box>
                <Button
                  variant="contained"
                  startIcon={
                    isDuplicating ? (
                      <CircularProgress size={16} color="inherit" />
                    ) : (
                      <ContentCopyRounded />
                    )
                  }
                  disabled={
                    !sourceTermId ||
                    !targetTermId ||
                    sourceTermId === targetTermId ||
                    isDuplicating
                  }
                  onClick={submit}
                >
                  {isDuplicating ? 'Duplicating…' : 'Duplicate offerings'}
                </Button>
              </Box>
            </Stack>
          </Card>

          {result && (
            <Stack spacing={2}>
              <Card sx={{ p: { xs: 2, sm: 3 } }}>
                <Stack spacing={1.5}>
                  <Typography variant="h6">
                    {termName(result.sourceTerm)} → {termName(result.targetTerm)}
                  </Typography>
                  <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    <Chip label={`Copied ${result.summary.copied}`} />
                    <Chip label={`Skipped ${result.summary.skipped}`} />
                    <Chip
                      label={`Conflicts ${result.summary.conflicts}`}
                      color={result.summary.conflicts ? 'warning' : 'default'}
                    />
                  </Stack>
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    Review each draft and its listed conflicts before publishing.
                  </Typography>
                </Stack>
              </Card>

              {result.copied.length > 0 && (
                <Card sx={{ p: { xs: 2, sm: 3 } }}>
                  <Typography variant="h6" sx={{ mb: 1 }}>
                    Copied drafts
                  </Typography>
                  <Stack spacing={0.75}>
                    {result.copied.map((item) => (
                      <Typography key={item.offeringId} variant="body2">
                        <strong>{item.course}</strong> · {item.slots} slot groups · Unpublished
                        draft
                      </Typography>
                    ))}
                  </Stack>
                </Card>
              )}

              {result.skipped.length > 0 && (
                <Card sx={{ p: { xs: 2, sm: 3 } }}>
                  <Typography variant="h6" sx={{ mb: 1 }}>
                    Skipped existing offerings
                  </Typography>
                  <Stack spacing={0.75}>
                    {result.skipped.map((item) => (
                      <Typography key={item.course} variant="body2">
                        <strong>{item.course}</strong> · {item.reason}
                      </Typography>
                    ))}
                  </Stack>
                </Card>
              )}

              {result.conflicts.length > 0 && (
                <Card sx={{ p: { xs: 2, sm: 3 } }}>
                  <Typography variant="h6" sx={{ mb: 1 }}>
                    Conflicts to review
                  </Typography>
                  <Stack spacing={1}>
                    {result.conflicts.map((conflict, index) => (
                      <Alert key={`${conflict.type}-${index}`} severity="warning">
                        <strong>{conflict.type.toLowerCase()} conflict:</strong> {conflict.course}{' '}
                        {conflict.slot} ({meetingText(conflict.meeting)}) clashes with{' '}
                        {conflict.clashesWith.course} {conflict.clashesWith.slot} (
                        {meetingText(conflict.clashesWith.meeting)})
                        {conflict.instructor ? ` · Instructor: ${conflict.instructor}` : ''}
                      </Alert>
                    ))}
                  </Stack>
                </Card>
              )}
            </Stack>
          )}
        </Stack>
      )}
    </PageLayout>
  );
}
