import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import PrintRounded from '@mui/icons-material/PrintRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router-dom';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import EmptyState from '../../../components/common/EmptyState';
import { useFetch } from '../../../hooks/useFetch';
import { labelFor } from '../../../constants/labels';
import { FadeIn } from '../../../motion';
import { liquid, monoFamily, sessionTone } from '../../../theme/tokens';
import { registrationApi } from '../api';
import { processedScheduleRows } from '../processedScheduleRows';
import './processedSchedule.css';

// On screen the table reads like the app's lists: glass header, hairline rows, larger type.
// processedSchedule.css strips all of it for print (plain black-on-white, every border).
const screenTable = {
  '@media screen': {
    '& th, & td': { border: 0, borderBottom: '1px solid', borderColor: 'divider', px: 2, py: 1.5 },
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
  return (
    <main className="processed-schedule">
      <Stack direction="row" spacing={1.5} className="schedule-print-controls">
        <Button
          component={RouterLink}
          to="/my-schedule"
          variant="outlined"
          startIcon={<ArrowBackRounded />}
        >
          Back to My schedule
        </Button>
        <Button
          variant="contained"
          startIcon={<PrintRounded />}
          disabled={loading || Boolean(error) || !data}
          onClick={() => window.print()}
        >
          Print schedule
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
            sx={{ p: { xs: 2, md: 3.5 } }}
          >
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
                        {/* The session colour, on screen only */}
                        <Box
                          component="span"
                          className="session-dot"
                          aria-hidden
                          sx={{
                            display: 'inline-block',
                            width: 9,
                            height: 9,
                            mr: 1,
                            borderRadius: '3px',
                            bgcolor: sessionTone(row.type).bg,
                            backgroundImage: liquid.gloss,
                          }}
                        />
                        {labelFor(row.type)}
                      </td>
                      <td>{row.groupNumber}</td>
                      <td>{labelFor(row.day)}</td>
                      <td className="mono">{row.startTime}</td>
                      <td className="mono">{row.endTime}</td>
                      <td>{row.room}</td>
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
