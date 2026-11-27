import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import PrintRounded from '@mui/icons-material/PrintRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import EmptyState from '../../../components/common/EmptyState';
import { useFetch } from '../../../hooks/useFetch';
import { labelFor } from '../../../constants/labels';
import { FadeIn } from '../../../motion';
import { liquid, monoFamily, sessionTone } from '../../../theme/tokens';
import { useToast } from '../../../hooks/useToast';
import WeeklySchedule from '../../schedules/components/WeeklySchedule';
import { registrationApi } from '../api';
import { downloadProcessedSchedule } from '../downloadProcessedSchedule';
import { processedScheduleRows } from '../processedScheduleRows';
import './processedSchedule.css';

// On screen the table reads like the app's lists: glass header, hairline rows, larger type.
// processedSchedule.css strips all of it for print (plain black-on-white, every border).
const screenTable = {
  '@media screen': {
    '& th, & td': { border: 0, borderBottom: '1px solid', borderColor: 'divider', px: 2, py: 1 },
    '& th': {
      fontSize: '0.8125rem',
      fontWeight: 600,
      color: 'text.secondary',
      bgcolor: 'rgba(255,255,255,.35)',
    },
    '& td': { fontSize: '0.9375rem' },
    '& td.mono': { fontFamily: monoFamily, fontSize: '0.8125rem' },
    '& tbody tr:last-of-type td': { borderBottom: 0 },
    '& tbody tr:hover td': { bgcolor: 'rgba(255,255,255,.45)' },
  },
};

// REQ-49: standalone protected page avoids printing the application shell.
export default function ProcessedSchedulePage() {
  const { data, loading, error, reload } = useFetch(() => registrationApi.processedSchedule());
  const toast = useToast();
  const navigate = useNavigate();
  const [downloading, setDownloading] = useState(false);
  const [printing, setPrinting] = useState(false);

  async function download() {
    setDownloading(true);
    try {
      await downloadProcessedSchedule(data);
      toast.success('Schedule downloaded');
    } catch {
      toast.error('The schedule could not be downloaded. Try again, or print it instead.');
    } finally {
      setDownloading(false);
    }
  }
  // REQ-49: Print and Download PDF use the same timetable and table layout.
  async function print() {
    setPrinting(true);
    try {
      await downloadProcessedSchedule(data, { print: true });
    } catch (failure) {
      toast.error(failure.message || 'The schedule could not be printed. Try again.');
    } finally {
      setPrinting(false);
    }
  }
  return (
    <main className="processed-schedule">
      {/* Where this page sits: never rely on the browser's Back (hidden when printing) */}
      <Box
        component="nav"
        aria-label="Breadcrumb"
        className="schedule-print-controls"
        sx={{ display: 'flex', gap: 0.75, mb: 1, fontSize: 13, color: 'text.secondary' }}
      >
        <Box component={RouterLink} to="/" sx={{ color: 'inherit' }}>
          Home
        </Box>
        <span aria-hidden>›</span>
        <Box component={RouterLink} to="/my-schedule" sx={{ color: 'inherit' }}>
          My schedule
        </Box>
        <span aria-hidden>›</span>
        <Box component="span" sx={{ color: 'text.primary' }}>
          Processed schedule
        </Box>
      </Box>
      <Stack direction="row" spacing={1.5} className="schedule-print-controls">
        <Button
          component={RouterLink}
          to="/my-schedule"
          // back to the page you came from; My schedule when this page was opened directly
          onClick={(event) => {
            if ((window.history.state?.idx ?? 0) > 0) {
              event.preventDefault();
              navigate(-1);
            }
          }}
          variant="outlined"
          startIcon={<ArrowBackRounded />}
        >
          Back
        </Button>
        <Button
          variant="outlined"
          startIcon={<PrintRounded />}
          disabled={loading || Boolean(error) || !data}
          loading={printing}
          onClick={print}
        >
          Print schedule
        </Button>
        <Button
          variant="contained"
          loading={downloading}
          disabled={loading || Boolean(error) || !data}
          onClick={download}
        >
          Download PDF
        </Button>
      </Stack>
      {loading ? (
        <LoadingState variant="details" rows={6} />
      ) : error ? (
        <Card>
          <ErrorState error={error} onRetry={reload} />
        </Card>
      ) : !data ? (
        <Card>
          <EmptyState
            title="No processed schedule available."
            description="Your schedule must be processed before it can be printed. Contact your Coordinator or Advisor."
          />
        </Card>
      ) : (
        <FadeIn variant="drop">
          <Card
            component="article"
            className="processed-schedule-sheet"
            sx={{ p: { xs: 2, md: 3 } }}
          >
            <Typography
              className="processed-schedule-eyebrow"
              sx={{
                display: 'inline-block',
                mb: 1,
                px: 1.25,
                py: 0.25,
                borderRadius: 999,
                bgcolor: 'grey.900',
                color: 'common.white',
                fontSize: '0.75rem',
                fontWeight: 600,
              }}
            >
              Processed
            </Typography>
            <Typography variant="h4" component="h1">
              Processed weekly schedule
            </Typography>
            <Typography sx={{ mt: 1, fontSize: '1.0625rem', fontWeight: 600 }}>
              {data.student.fullName} — Student ID:{' '}
              <Typography component="span" variant="mono" sx={{ fontSize: 'inherit' }}>
                {data.student.studentId}
              </Typography>
            </Typography>
            <Typography sx={{ color: 'text.secondary', mt: 0.25 }}>
              {labelFor(data.term.season)} {data.term.academicYear} — All times are Cairo time
            </Typography>
            {/* The same week grid as My schedule, so the processed schedule reads as a timetable */}
            <div className="processed-schedule-week">
              <WeeklySchedule
                wrapNames
                laneHeight={92}
                // the print payload carries no slot ids, and the grid needs one per block
                items={data.items.map((item, itemIndex) => ({
                  ...item,
                  slots: item.slots.map((slot, slotIndex) => ({
                    ...slot,
                    _id: slot._id ?? `${itemIndex}-${slotIndex}`,
                  })),
                }))}
              />
            </div>
            <p className="processed-schedule-scroll-hint">
              Scroll the table sideways to see every column.
            </p>
            <Box
              className="processed-schedule-table"
              sx={{
                mt: 2.5,
                '@media screen': { ...liquid.tile, borderRadius: '16px' },
              }}
            >
              <Box component="table" sx={screenTable}>
                <thead>
                  <tr>
                    {[
                      'Course code',
                      'Course name',
                      'Type',
                      'Group',
                      'Day',
                      'Start',
                      'End',
                      'Room',
                    ].map((label) => (
                      <th key={label} scope="col">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {processedScheduleRows(data).map((row, index) => (
                    <tr key={index}>
                      <td className="mono">{row.code}</td>
                      <td className="course-name">{row.name}</td>
                      <td>
                        {/* A solid chip of the session colour on screen; plain text on paper */}
                        <Box
                          component="span"
                          className="session-chip"
                          sx={{
                            display: 'inline-block',
                            px: 1.25,
                            py: 0.25,
                            borderRadius: 999,
                            fontSize: '0.8125rem',
                            fontWeight: 600,
                            bgcolor: sessionTone(row.type).bg,
                            color: sessionTone(row.type).fg,
                          }}
                        >
                          {labelFor(row.type)}
                        </Box>
                      </td>
                      <td>{row.groupNumber}</td>
                      <td>{labelFor(row.day)}</td>
                      <td className="mono">{row.startTime}</td>
                      <td className="mono">{row.endTime}</td>
                      <td className="mono">{row.room}</td>
                    </tr>
                  ))}
                </tbody>
              </Box>
            </Box>
          </Card>
        </FadeIn>
      )}
    </main>
  );
}
