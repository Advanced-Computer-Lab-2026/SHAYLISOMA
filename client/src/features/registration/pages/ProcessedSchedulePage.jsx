import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { Link as RouterLink } from 'react-router-dom';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import EmptyState from '../../../components/common/EmptyState';
import { useFetch } from '../../../hooks/useFetch';
import { labelFor } from '../../../constants/labels';
import { registrationApi } from '../api';
import { processedScheduleRows } from '../processedScheduleRows';
import './processedSchedule.css';

// REQ-49: standalone protected page avoids printing the application shell.
export default function ProcessedSchedulePage() {
  const { data, loading, error, reload } = useFetch(() => registrationApi.processedSchedule());
  return (
    <main className="processed-schedule">
      <Stack direction="row" spacing={2} className="schedule-print-controls">
        <Button component={RouterLink} to="/my-schedule">
          Back to My schedule
        </Button>
        <Button
          variant="contained"
          disabled={loading || Boolean(error) || !data}
          onClick={() => window.print()}
        >
          Print schedule
        </Button>
      </Stack>
      {loading ? (
        <LoadingState variant="details" rows={6} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        <EmptyState
          title="No processed schedule available."
          description="Your schedule must be processed before it can be printed. Contact your Coordinator or Advisor."
        />
      ) : (
        <article>
          <h1>Processed weekly schedule</h1>
          <p>
            {data.student.fullName} — Student ID: {data.student.studentId}
          </p>
          <p>
            {labelFor(data.term.season)} {data.term.academicYear} — All times are Cairo time
          </p>
          <p className="processed-schedule-scroll-hint">
            Scroll the table sideways to see every column.
          </p>
          <div className="processed-schedule-table">
            <table>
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
                    <td>{row.code}</td>
                    <td className="course-name">{row.name}</td>
                    <td>{labelFor(row.type)}</td>
                    <td>{row.groupNumber}</td>
                    <td>{labelFor(row.day)}</td>
                    <td>{row.startTime}</td>
                    <td>{row.endTime}</td>
                    <td>{row.room}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      )}
    </main>
  );
}
