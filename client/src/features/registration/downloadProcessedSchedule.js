import { DAYS } from '../../constants/enums';
import { labelFor } from '../../constants/labels';
import { processedScheduleRows } from './processedScheduleRows';

// REQ-49: the processed schedule as a PDF file: the week as a grid (days down the side, the
// day's periods across), then every meeting in a table. Loaded on click, so the PDF library
// is not part of the page's first download.
export async function downloadProcessedSchedule(schedule, { print = false } = {}) {
  // Open synchronously from the click so browsers do not block the PDF print tab.
  const printTab = print ? window.open('', '_blank') : null;
  if (print && !printTab)
    throw new Error('The browser blocked the print tab. Allow pop-ups and retry.');
  try {
    const [{ jsPDF }, { default: autoTable }] = await Promise.all([
      import('jspdf'),
      import('jspdf-autotable'),
    ]);
    const rows = processedScheduleRows(schedule);
    const term = `${labelFor(schedule.term.season)} ${schedule.term.academicYear}`;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

    doc.setFontSize(16);
    doc.text('Processed weekly schedule', 40, 44);
    doc.setFontSize(10);
    doc.text(`${schedule.student.fullName} · Student ID ${schedule.student.studentId}`, 40, 62);
    doc.text(`${term} · All times are Cairo time`, 40, 76);

    const periods = [...new Set(rows.map((row) => `${row.startTime}–${row.endTime}`))].sort();
    autoTable(doc, {
      startY: 92,
      head: [['', ...periods]],
      body: Object.values(DAYS).map((day) => [
        labelFor(day),
        ...periods.map((period) =>
          rows
            .filter((row) => row.day === day && `${row.startTime}–${row.endTime}` === period)
            .map(
              (row) =>
                `${row.name}\n${row.code} · ${labelFor(row.type)} ${row.groupNumber}\n${row.room}`,
            )
            .join('\n\n'),
        ),
      ]),
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 5, valign: 'middle', minCellHeight: 44 },
      headStyles: { fillColor: [17, 17, 17], textColor: 255, halign: 'center' },
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 70 } },
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 24,
      head: [['Course code', 'Course name', 'Type', 'Group', 'Day', 'Start', 'End', 'Room']],
      body: rows.map((row) => [
        row.code,
        row.name,
        labelFor(row.type),
        row.groupNumber,
        labelFor(row.day),
        row.startTime,
        row.endTime,
        row.room,
      ]),
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [17, 17, 17], textColor: 255 },
    });

    if (print) {
      doc.autoPrint();
      const url = URL.createObjectURL(doc.output('blob'));
      printTab.location.replace(url);
      // The viewer owns the opened document; keep its blob alive long enough to load and print.
      setTimeout(() => URL.revokeObjectURL(url), 120000);
    } else {
      doc.save(`schedule-${schedule.student.studentId}-${term.replace(/[^\w]+/g, '-')}.pdf`);
    }
  } catch (error) {
    printTab?.close();
    throw error;
  }
}
