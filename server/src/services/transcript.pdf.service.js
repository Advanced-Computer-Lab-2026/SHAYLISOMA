import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';

// Space kept free at the bottom of every page for the footer (drawn at pageHeight - 8).
const FOOTER_SPACE = 16;
// A section heading plus its description, table head and first row.
const SECTION_MIN_HEIGHT = 45;

function valueOrDash(value) {
  if (value === null || value === undefined || value === '') {
    return '-';
  }

  return String(value);
}

// Readable text for stored codes, matching the web page (client/src/constants/labels.js)
const LABELS = {
  NORMAL: 'Normal Student',
  ADVISING: 'Advising Student',
  CS: 'CS',
  DMET: 'DMET',
  GOOD_STANDING: 'Good Standing',
  PROBATION: 'Probation',
};

/** 'GOOD_STANDING' -> 'Good Standing'; unknown codes are title-cased the same way. */
export function labelFor(value) {
  if (value === null || value === undefined || value === '') return '-';
  if (LABELS[value]) return LABELS[value];
  return String(value)
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function getCourseCode(course) {
  return valueOrDash(course?.code);
}

function getCourseName(course) {
  return valueOrDash(course?.name);
}

function getStatusLabel(status) {
  switch (status) {
    case 'PASSED':
      return 'Passed';

    case 'FAILED':
      return 'Failed';

    case 'UNATTENDED':
      return 'Unattended';

    case 'IN_PROGRESS':
      return 'In Progress';

    default:
      return labelFor(status);
  }
}

function getPeriodLabel(period) {
  switch (period) {
    case 'WINTER':
      return 'Winter';

    case 'SPRING':
      return 'Spring';

    case 'SUMMER':
      return 'Summer';

    case 'FIRST_MAKEUP':
      return 'First Makeup';

    case 'SECOND_MAKEUP':
      return 'Second Makeup';

    default:
      return labelFor(period);
  }
}

function addPageHeader(doc, student) {
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('Student Transcript', 14, 18);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');

  doc.text(
    `Generated: ${new Date().toLocaleDateString()}`,
    196,
    18,
    { align: 'right' },
  );

  doc.setDrawColor(180, 180, 180);
  doc.line(14, 22, 196, 22);

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(
    valueOrDash(student?.fullName),
    14,
    31,
  );

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');

  doc.text(
    `Student ID: ${valueOrDash(student?.studentProfile?.studentId)}`,
    14,
    37,
  );

  doc.text(
    `Email: ${valueOrDash(student?.email)}`,
    14,
    43,
  );

  doc.text(
    `Major: ${labelFor(student?.studentProfile?.major)}`,
    110,
    37,
  );

  doc.text(
    `Student Type: ${labelFor(student?.studentProfile?.studentType)}`,
    110,
    43,
  );
}

function addSummaryTable(doc, data, startY) {
  const summary = data.academicSummary ?? {};
  const advisor = data.student?.studentProfile?.assignedAdvisor;

  autoTable(doc, {
    startY,
    head: [['Academic Summary', 'Value']],
    body: [
      ['Advisor', valueOrDash(advisor?.fullName)],
      ['GPA', valueOrDash(summary.gpa)],
      [
        'Completed Credit Hours',
        valueOrDash(summary.completedHours),
      ],
      [
        'Current Semester',
        valueOrDash(summary.currentSemester),
      ],
      [
        'Academic Standing',
        labelFor(summary.academicStanding),
      ],
    ],
    theme: 'grid',
    margin: { bottom: FOOTER_SPACE },
    styles: {
      fontSize: 9,
      cellPadding: 3,
    },
    headStyles: {
      fontStyle: 'bold',
    },
  });

  return doc.lastAutoTable.finalY;
}

function addCourseHistoryTable(doc, results, startY) {
  const rows = results.map((result) => [
    valueOrDash(result.academicYear),
    getPeriodLabel(result.period),
    getCourseCode(result.course),
    getCourseName(result.course),
    valueOrDash(result.creditHours),
    valueOrDash(result.grade),
    getStatusLabel(result.status),
  ]);

  autoTable(doc, {
    startY: startY + 8,
    head: [[
      'Academic Year',
      'Period',
      'Code',
      'Course',
      'Credits',
      'Grade',
      'Status',
    ]],
    body: rows.length > 0
      ? rows
      : [['-', '-', '-', 'No course results', '-', '-', '-']],
    theme: 'grid',
    margin: { bottom: FOOTER_SPACE },
    styles: {
      fontSize: 7.5,
      cellPadding: 2.5,
      overflow: 'linebreak',
    },
    headStyles: {
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 23 },
      1: { cellWidth: 20 },
      2: { cellWidth: 22 },
      3: { cellWidth: 48 },
      4: { cellWidth: 17 },
      5: { cellWidth: 17 },
      6: { cellWidth: 28 },
    },
  });

  return doc.lastAutoTable.finalY;
}

// Starts a new page when a section's heading and the start of its table don't fit, so a heading
// never sits on the footer or alone at the bottom of a page. Returns the Y to draw at.
export function sectionStart(doc, startY) {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (startY + SECTION_MIN_HEIGHT <= pageHeight - FOOTER_SPACE) return startY;
  doc.addPage();
  return 10;
}

function addMandatoryCandidatesTable(
  doc,
  candidates,
  sectionY,
) {
  const startY = sectionStart(doc, sectionY);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');

  doc.text(
    'Mandatory-Course Candidates',
    14,
    startY + 12,
  );

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');

  doc.text(
    'Courses with a failed or unattended result are included as mandatory-course candidates.',
    14,
    startY + 18,
  );

  const rows = candidates.map((result) => [
    getCourseCode(result.course),
    getCourseName(result.course),
    valueOrDash(result.academicYear),
    getPeriodLabel(result.period),
    valueOrDash(result.grade),
    getStatusLabel(result.status),
  ]);

  autoTable(doc, {
    startY: startY + 22,
    head: [[
      'Code',
      'Course',
      'Academic Year',
      'Period',
      'Grade',
      'Status',
    ]],
    body: rows.length > 0
      ? rows
      : [['-', 'No failed or unattended courses', '-', '-', '-', '-']],
    theme: 'grid',
    margin: { bottom: FOOTER_SPACE },
    styles: {
      fontSize: 7.5,
      cellPadding: 2.5,
      overflow: 'linebreak',
    },
    headStyles: {
      fontStyle: 'bold',
    },
  });

  return doc.lastAutoTable.finalY;
}

function addRemainingCoursesTable(
  doc,
  courses,
  sectionY,
) {
  const startY = sectionStart(doc, sectionY);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');

  doc.text(
    'Remaining Curriculum Courses',
    14,
    startY + 12,
  );

  const rows = courses.map((course) => [
    getCourseCode(course),
    getCourseName(course),
    valueOrDash(course.creditHours),
    course.prerequisites?.length ? course.prerequisites.join(', ') : 'None',
    valueOrDash(course.offeringSeasons?.map(getPeriodLabel).join(', ')),
    valueOrDash(course.recommendedSemester),
  ]);

  autoTable(doc, {
    startY: startY + 18,
    head: [[
      'Code',
      'Course',
      'Credits',
      'Prerequisites',
      'Offered',
      'Semester',
    ]],
    body: rows.length > 0
      ? rows
      : [['-', 'No remaining curriculum courses', '-', '-', '-', '-']],
    theme: 'grid',
    margin: { bottom: FOOTER_SPACE },
    styles: {
      fontSize: 7.5,
      cellPadding: 2.5,
      overflow: 'linebreak',
    },
    headStyles: {
      fontStyle: 'bold',
    },
  });

  return doc.lastAutoTable.finalY;
}

function addFooter(doc) {
  const pageCount = doc.internal.getNumberOfPages();

  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);

    const pageHeight =
      doc.internal.pageSize.getHeight();

    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');

    doc.text(
      `Page ${page} of ${pageCount}`,
      196,
      pageHeight - 8,
      { align: 'right' },
    );

    doc.text(
      'University Academic Transcript',
      14,
      pageHeight - 8,
    );
  }
}

// REQ-56
export function createTranscriptPdf(data) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const student = data.student ?? {};

  addPageHeader(doc, student);
  if (data.academicYear) {
    // REQ-55/56: a one-year transcript says which year it is
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.text(`Academic year: ${data.academicYear}`, 196, 24, { align: 'right' });
    doc.setFont('helvetica', 'normal');
  }

  let currentY = 50;

  currentY = addSummaryTable(
    doc,
    data,
    currentY,
  );

  currentY = addCourseHistoryTable(
    doc,
    data.results ?? [],
    currentY,
  );

  currentY = addMandatoryCandidatesTable(
    doc,
    data.mandatoryCourseCandidates ?? [],
    currentY + 8,
  );

  addRemainingCoursesTable(
    doc,
    data.remainingCourses ?? [],
    currentY + 8,
  );

  addFooter(doc);

  return Buffer.from(
    doc.output('arraybuffer'),
  );
}