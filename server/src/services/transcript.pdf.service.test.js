import assert from 'node:assert/strict';
import test from 'node:test';

import { createTranscriptPdf, labelFor, sectionStart } from './transcript.pdf.service.js';

test('REQ-56 creates a PDF buffer containing transcript data', () => {
  const data = {
    student: {
      fullName: 'Test Advising Student',
      email: 'test@student.guc.edu.eg',
      studentProfile: {
        studentId: '64-12345',
        studentType: 'ADVISING',
        major: 'CS',
      },
    },

    academicSummary: {
      gpa: 2.3,
      completedHours: 60,
      currentSemester: 5,
      academicStanding: 'GOOD_STANDING',
    },

    results: [
      {
        _id: '000000000000000000000100',
        academicYear: '2025/2026',
        period: 'SPRING',
        grade: 'B',
        status: 'PASSED',
        creditHours: 6,
        course: {
          code: 'CSEN 202',
          name: 'Data Structures',
          creditHours: 6,
          type: 'CORE',
        },
      },
      {
        _id: '000000000000000000000101',
        academicYear: '2026/2027',
        period: 'WINTER',
        grade: 'F',
        status: 'FAILED',
        creditHours: 6,
        course: {
          code: 'CSEN 301',
          name: 'Current Failed Course',
          creditHours: 6,
          type: 'CORE',
        },
      },
    ],

    mandatoryCourseCandidates: [
      {
        _id: '000000000000000000000101',
        academicYear: '2026/2027',
        period: 'WINTER',
        grade: 'F',
        status: 'FAILED',
        creditHours: 6,
        course: {
          code: 'CSEN 301',
          name: 'Current Failed Course',
          creditHours: 6,
          type: 'CORE',
        },
      },
    ],

    remainingCourses: [
      {
        _id: '000000000000000000000102',
        code: 'CSEN 401',
        name: 'Remaining Course',
        creditHours: 6,
        type: 'CORE',
        recommendedSemester: 4,
      },
    ],
  };

  const pdfBuffer = createTranscriptPdf(data);

  assert.ok(Buffer.isBuffer(pdfBuffer));
  assert.ok(pdfBuffer.length > 0);

  // A valid PDF starts with the %PDF header.
  assert.equal(
    pdfBuffer.subarray(0, 4).toString('ascii'),
    '%PDF',
  );
});

test('REQ-56 creates a PDF when transcript sections are empty', () => {
  const data = {
    student: {
      fullName: 'Empty Transcript Student',
      email: 'empty@student.guc.edu.eg',
      studentProfile: {
        studentId: '64-99999',
        studentType: 'ADVISING',
        major: 'CS',
      },
    },

    academicSummary: {
      gpa: null,
      completedHours: 0,
      currentSemester: 1,
      academicStanding: null,
    },

    results: [],
    mandatoryCourseCandidates: [],
    remainingCourses: [],
  };

  const pdfBuffer = createTranscriptPdf(data);

  assert.ok(Buffer.isBuffer(pdfBuffer));
  assert.ok(pdfBuffer.length > 0);
  assert.equal(
    pdfBuffer.subarray(0, 4).toString('ascii'),
    '%PDF',
  );
});
test('REQ-56 the PDF shows readable labels instead of stored codes', () => {
  const pdf = createTranscriptPdf({
    student: {
      fullName: 'Label Student',
      email: 'label@student.guc.edu.eg',
      studentProfile: { studentId: '55-1234', studentType: 'ADVISING', major: 'DMET' },
    },
    academicSummary: { gpa: 2.1, completedHours: 30, currentSemester: 5, academicStanding: 'PROBATION' },
    results: [],
    mandatoryCourseCandidates: [],
    remainingCourses: [],
  }).toString('latin1');

  assert.match(pdf, /Student Type: Advising Student/);
  assert.match(pdf, /\(Probation\)/);
  assert.doesNotMatch(pdf, /PROBATION|Student Type: ADVISING/);
  assert.equal(labelFor('GOOD_STANDING'), 'Good Standing');
  assert.equal(labelFor('SECOND_MAKEUP'), 'Second Makeup');
  assert.equal(labelFor(null), '-');
});

test('REQ-56 a section that would reach the footer starts on a new page', () => {
  let pages = 1;
  const doc = {
    internal: { pageSize: { getHeight: () => 297 } },
    addPage: () => {
      pages += 1;
    },
  };
  assert.equal(sectionStart(doc, 120), 120);
  assert.equal(pages, 1);
  const moved = sectionStart(doc, 250);
  assert.equal(pages, 2);
  assert.ok(moved < 30);
});
