// Owner: Person 5 (Terms & course catalogue). Evaluation DB: "All CS and DMET courses" + "10 existing
// electives" + English and German courses (AGENTS.md §11), copied from the requirements sheet's
// "MET and DMET Curriculum" tab. Loaded through the REQ-128 CSV import, so the seed obeys exactly
// the same validation as an Administrator's upload.
//
// Sheet conventions used here:
// - creditHours = the sheet's "Total Hours" (DMET 502 shows 0 in one place; 6 is correct, §12).
// - "CHEMp/CHEMt 102" and "PHYSp/PHYSt 301" become CHEMP/CHEMT and PHYSP/PHYST (codes are upper case).
// - The sheet gives no code where it says "xxxx". The 10 electives (our own) fill the "Elective I / II"
//   rows. The Seminar is a real course, so it gets the plain code SEM 1001 (the app needs one).
// - Semester 8 is the bachelor project, so it has no courses.
import { COURSE_TYPES, FACULTY, MAJORS, SEASONS } from '../../constants/enums.js';
import { importCourses } from '../../services/courseImport.service.js';

const BOTH = [MAJORS.CS, MAJORS.DMET];
const CS = [MAJORS.CS];
const DMET = [MAJORS.DMET];

// [code, name, lecture, tutorial, lab, prerequisites, majors]
const CURRICULUM = {
  1: [
    ['CSEN 102', 'Introduction to Computer Science', 2, 2, 2, [], BOTH],
    ['MATH 103', 'Maths', 4, 4, 0, [], BOTH],
    ['CHEMP 102', 'Chemistry (p)', 0, 0, 2, [], BOTH],
    ['CHEMT 102', 'Chemistry (t)', 2, 2, 0, [], BOTH],
    ['PHYS 101', 'Physics', 3, 2, 0, [], BOTH],
    ['EDPT 201', 'Production Technology', 1, 2, 0, [], BOTH],
  ],
  2: [
    ['MATH 203', 'Mathematics I', 4, 4, 0, ['MATH 103'], BOTH],
    ['PHYS 202', 'Physics II', 3, 2, 0, ['PHYS 101'], BOTH],
    ['CSEN 202', 'Introduction to Computer Programming', 2, 2, 2, ['CSEN 102'], BOTH],
    ['ENGD 301', 'Engineering Drawing & Design', 1, 2, 0, [], BOTH],
    ['ELCT 201', 'Digital Logic Design', 2, 2, 0, [], BOTH],
  ],
  3: [
    ['MATH 301', 'Mathematics III', 4, 4, 0, ['MATH 103', 'MATH 203'], BOTH],
    ['PHYSP 301', 'Physics III (p)', 0, 0, 2, [], BOTH],
    ['PHYST 301', 'Physics III (t)', 3, 2, 0, ['PHYS 101', 'PHYS 202'], BOTH],
    ['ELCT 301', 'Electric Circuits I', 2, 2, 2, [], BOTH],
    ['CSEN 301', 'Data Structures and Algorithms', 2, 2, 2, ['CSEN 102', 'CSEN 202'], BOTH],
  ],
  4: [
    [
      'MATH 401',
      'Mathematics IV Probability and Statistics',
      2,
      2,
      0,
      ['MATH 103', 'MATH 203', 'MATH 301'],
      BOTH,
    ],
    ['CSEN 403', 'Concepts of Programming Languages', 2, 2, 0, ['CSEN 202'], BOTH],
    ['CSIS 402', 'Computer Organization and System Programming', 2, 2, 0, ['ELCT 201'], BOTH],
    ['CSEN 401', 'Computer Programming Lab', 2, 0, 2, ['CSEN 202', 'CSEN 301'], BOTH],
    ['ELCT 401', 'Electric Circuits II', 2, 2, 2, ['ELCT 301'], BOTH],
    ['COMM 401', 'Signal and System Theory', 2, 2, 2, ['MATH 103'], BOTH],
  ],
  5: [
    ['MATH 501', 'Mathematics V (Discrete Math)', 2, 2, 0, [], BOTH],
    ['DMET 501', 'Introduction to Media Engineering', 2, 2, 0, ['CSEN 202'], BOTH],
    ['CSEN 501', 'Data Base I', 2, 2, 2, [], BOTH],
    ['CSEN 503', 'Introduction to Communication Networks', 2, 2, 0, ['CSEN 301'], BOTH],
    ['CSEN 605', 'Digital System Design', 2, 2, 0, [], BOTH],
    ['CSEN 502', 'Theory of Computation', 4, 2, 0, ['CSEN 202'], CS],
    // DMET students take it in semester 5, CS students in semester 7 (see SEMESTER_OVERRIDES)
    ['DMET 502', 'Computer Graphics', 2, 2, 2, ['CSEN 202', 'CSEN 301'], BOTH],
  ],
  6: [
    ['CSEN 601', 'Computer System Architecture', 2, 2, 2, ['ELCT 201', 'CSIS 402'], BOTH],
    ['CSEN 602', 'Operating Systems', 2, 2, 0, ['CSEN 301'], BOTH],
    ['MNGT 601', 'Introduction to Management', 2, 0, 0, [], BOTH],
    ['DMET 602', 'Network and Media Lab', 2, 0, 2, ['CSEN 503'], BOTH],
    ['CSEN 603', 'Software Engineering', 2, 0, 2, [], CS],
    ['CSEN 604', 'Data Bases II', 2, 0, 2, ['CSEN 501'], CS],
    ['DMET 601', 'Web Technologies and Usability', 2, 0, 2, ['CSEN 202'], DMET],
    ['DMET 603', 'Digital Signal Processing', 2, 2, 0, ['COMM 401'], DMET],
  ],
  7: [
    ['CSEN 701', 'Embedded System Architecture', 3, 2, 0, [], BOTH],
    ['CSEN 703', 'Analysis and Design of Algorithms', 2, 2, 0, [], CS],
    ['CSEN 702', 'Microprocessors', 3, 2, 0, ['CSEN 601'], CS],
    ['CSEN 704', 'Advanced Computer Lab', 0, 0, 4, [], CS],
    [
      'DMET 702',
      'Visualization and Animation',
      3,
      2,
      2,
      ['CSEN 202', 'CSEN 301', 'DMET 502'],
      DMET,
    ],
    ['DMET 703', 'Video and Audio Technology', 2, 2, 0, ['DMET 603'], DMET],
    ['DMET 704', 'Multimedia & Networking', 2, 2, 0, ['CSEN 503'], DMET],
    ['DMET 706', 'Advanced Media Lab', 0, 0, 4, [], DMET],
  ],
  9: [
    ['DMET 901', 'Computer Vision', 2, 2, 0, ['DMET 502'], BOTH],
    ['CSEN 901', 'Artificial Intelligence', 2, 2, 0, ['CSEN 301'], CS],
    ['CSEN 903', 'Advanced Computer Lab', 0, 0, 4, [], CS],
    ['DMET 902', 'Advanced Video Processing', 2, 2, 0, ['DMET 603', 'DMET 703'], DMET],
    ['DMET 904', 'Advanced Media Lab', 0, 0, 4, [], DMET],
  ],
  10: [
    ['HUMA 1001', 'Project Management', 2, 2, 0, [], BOTH],
    ['SEM 1001', 'Seminar', 2, 0, 0, [], BOTH],
    ['CSEN 1001', 'Computer and Network Security', 2, 2, 0, [], CS],
    ['CSEN 1002', 'Advanced Computer Lab', 0, 0, 4, [], CS],
    ['CSEN 1003', 'Compiler', 2, 2, 0, ['CSEN 502'], CS],
    ['DMET 1001', 'Image Processing', 2, 2, 0, ['DMET 603'], DMET],
    ['DMET 1002', 'Advanced Media Lab', 0, 0, 4, [], DMET],
    ['DMET 1003', 'Audio and Acoustics', 2, 2, 0, ['DMET 603', 'COMM 401'], DMET],
  ],
};

// A course listed under one semester but taken by another major in a different semester
export const SEMESTER_OVERRIDES = { 'DMET 502': { [MAJORS.CS]: 7 } };

// Req 60: "Humanities are German courses, Seminar, Introduction to Management and Project Management."
const HUMANITIES = ['SEM 1001', 'MNGT 601', 'HUMA 1001'];

// English and German, "usually assigned from semesters 1–4". The sheet gives total hours only.
export const LANGUAGES = [
  ['SM 101', 'Scientific Methods', 2, 1],
  ['AS 102', 'English for Academic Purposes', 2, 1],
  ['CPS 402', 'Communication and Presentation Skills', 2, 4],
  ['RPW 401', 'Research Paper Writing', 2, 4],
  ['DE 101', 'German 1', 4, 1],
  ['DE 202', 'German 2', 4, 2],
  ['DE 303', 'German 3', 4, 3],
  ['DE 404', 'German 4', 4, 4],
];

// "10 existing electives": 2 lecture + 2 tutorial hours like the sheet's Elective rows; open to both majors
const ELECTIVES = [
  ['CSEN 905', 'Machine Learning', 9],
  ['CSEN 907', 'Natural Language Processing', 10],
  ['CSEN 909', 'Cloud Computing', 9],
  ['CSEN 911', 'Distributed Systems', 10],
  ['CSEN 913', 'Mobile Application Development', 9],
  ['DMET 905', 'Augmented and Virtual Reality', 9],
  ['DMET 907', 'Game Design and Development', 10],
  ['DMET 909', 'Human-Computer Interaction', 9],
  ['DMET 911', '3D Modelling', 10],
  ['DMET 913', 'Speech Processing', 10],
];

const BOTH_SEASONS = [SEASONS.WINTER, SEASONS.SPRING];

export const COURSES = [
  ...Object.entries(CURRICULUM).flatMap(([semester, rows]) =>
    rows.map(([code, name, lectureHours, tutorialHours, labHours, prerequisites, majors]) => ({
      code,
      name,
      creditHours: code === 'DMET 502' ? 6 : lectureHours + tutorialHours + labHours,
      lectureHours,
      tutorialHours,
      labHours,
      type: HUMANITIES.includes(code) ? COURSE_TYPES.HUMA : COURSE_TYPES.CORE,
      majors,
      recommendedSemester: Number(semester),
      offeringSeasons: BOTH_SEASONS,
      prerequisites,
    })),
  ),
  ...LANGUAGES.map(([code, name, hours, semester]) => ({
    code,
    name,
    creditHours: hours,
    lectureHours: hours,
    tutorialHours: 0,
    labHours: 0,
    type: code.startsWith('DE ') ? COURSE_TYPES.HUMA : COURSE_TYPES.CORE, // German only (Req 60)
    majors: BOTH,
    recommendedSemester: semester,
    offeringSeasons: BOTH_SEASONS,
    prerequisites: [],
  })),
  ...ELECTIVES.map(([code, name, semester]) => ({
    code,
    name,
    creditHours: 4,
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
    type: COURSE_TYPES.ELECTIVE,
    majors: BOTH,
    recommendedSemester: semester,
    offeringSeasons: BOTH_SEASONS,
    prerequisites: [],
  })),
];

const COLUMNS = [
  'code',
  'name',
  'creditHours',
  'lectureHours',
  'tutorialHours',
  'labHours',
  'type',
  'faculty',
  'majors',
  'recommendedSemester',
  'offeringSeasons',
  'prerequisites',
];
const cell = (value) => {
  const text = Array.isArray(value) ? value.join(';') : String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

/** The catalogue as a REQ-128 import file (also handy as a sample upload). */
export function coursesCsv(courses = COURSES) {
  const rows = courses.map((course) =>
    COLUMNS.map((column) => cell(column === 'faculty' ? FACULTY : course[column])).join(','),
  );
  return [COLUMNS.join(','), ...rows].join('\n');
}

export const coursesSeeder = {
  name: 'Courses',
  async run() {
    const { total } = await importCourses(Buffer.from(coursesCsv()));
    const electives = COURSES.filter((c) => c.type === COURSE_TYPES.ELECTIVE).length;
    return `${total} courses (${electives} electives, ${LANGUAGES.length} English/German)`;
  },
};
