import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import EmptyState from '../../../components/common/EmptyState';
import { useFetch } from '../../../hooks/useFetch';
import { labelFor } from '../../../constants/labels';
import { useToast } from '../../../hooks/useToast';
import WeeklySchedule from '../../schedules/components/WeeklySchedule';
import { registrationApi } from '../api';
import { downloadProcessedSchedule } from '../downloadProcessedSchedule';
import { processedScheduleRows } from '../processedScheduleRows';
import './processedSchedule.css';

// REQ-49: standalone protected page avoids printing the application shell.
export default function ProcessedSchedulePage() {
  const { data, loading, error, reload } = useFetch(() => registrationApi.processedSchedule());
  const toast = useToast();
  const [downloading, setDownloading] = useState(false);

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
  return (
    <main className="processed-schedule">
      <Stack direction="row" spacing={2} className="schedule-print-controls">
        <Button component={RouterLink} to="/my-schedule">
          Back to My schedule
        </Button>
        <Button
          variant="outlined"
          disabled={loading || Boolean(error) || !data}
          onClick={() => window.print()}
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
          {/* The same week grid as My schedule, so the processed schedule reads as a timetable */}
          <div className="processed-schedule-week">
            <WeeklySchedule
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
          <h2>All meetings</h2>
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
