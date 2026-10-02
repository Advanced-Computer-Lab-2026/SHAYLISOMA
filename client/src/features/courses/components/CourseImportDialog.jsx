import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import FormDialog from '../../../components/common/FormDialog';
import { useToast } from '../../../hooks/useToast';
import { coursesApi } from '../api';

// REQ-128
export default function CourseImportDialog({ onClose, onImported }) {
  const [file, setFile] = useState(null);
  const [isImporting, setIsImporting] = useState(false);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState([]);
  const toast = useToast();
  async function submit() {
    setErrors([]);
    if (!file) {
      setMessage('Choose a CSV file');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setMessage('CSV files must be 2 MB or smaller');
      return;
    }
    setIsImporting(true);
    setMessage('');
    try {
      const { data } = await coursesApi.importCsv(file);
      toast.success(
        `Imported ${data.total} courses: ${data.created} created, ${data.updated} updated`,
      );
      onImported();
    } catch (error) {
      setMessage(error.message);
      setErrors((error.errors ?? []).map((item, index) => ({ ...item, _id: index })));
    } finally {
      setIsImporting(false);
    }
  }
  return (
    <FormDialog
      open
      title="Import courses"
      submitLabel="Import CSV"
      loading={isImporting}
      onClose={onClose}
      onSubmit={submit}
      maxWidth="md"
      description="Existing course codes will be updated. New codes will be created. If any row is invalid, nothing is imported."
    >
      <Button component="a" href="/templates/courses.csv" download variant="outlined">
        Download CSV template
      </Button>
      <Typography variant="body2">
        Use semicolons within majors, offeringSeasons, and prerequisites. Leave prerequisites blank
        when none apply. Maximum file size: 2 MB.
      </Typography>
      <Button component="label" variant="outlined" disabled={isImporting}>
        Choose CSV
        <input
          hidden
          type="file"
          accept=".csv,text/csv"
          disabled={isImporting}
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? null);
            setErrors([]);
            setMessage('');
          }}
        />
      </Button>
      <Typography variant="body2">{file?.name ?? 'No file selected'}</Typography>
      {message && (
        <Alert severity="error" sx={{ minHeight: 'min-content' }}>
          {message}
          {errors.length > 0 && (
            <Box
              component="ul"
              aria-label="CSV validation errors"
              sx={{
                m: 0,
                mt: 1,
                pl: 2.5,
                maxHeight: 240,
                overflowY: 'auto',
                overflowWrap: 'anywhere',
              }}
            >
              {errors.map((error) => (
                <Typography component="li" variant="body2" key={error._id} sx={{ mb: 0.5 }}>
                  <Box component="span" sx={{ fontWeight: 700 }}>
                    {error.field}:{' '}
                  </Box>
                  {error.message}
                </Typography>
              ))}
            </Box>
          )}
        </Alert>
      )}
    </FormDialog>
  );
}
