import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createRoutesFromElements, matchRoutes, MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

// REQ-114/115: inspect the real route tree and server-render read-only views without API/DB calls.
test('graduation student UI and route guards', async (t) => {
  const clientRoot = fileURLToPath(new URL('../../../client/', import.meta.url));
  const server = await createServer({
    root: clientRoot,
    configFile: `${clientRoot}/vite.config.js`,
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  });
  t.after(() => server.close());
  const { default: AppRoutes } = await server.ssrLoadModule('/src/routes/AppRoutes.jsx');
  const routes = createRoutesFromElements(AppRoutes().props.children.props.children);

  await t.test(
    'REQ-114/115: all student pages require Advising Student guards; staff routes stay separate',
    () => {
      for (const url of [
        '/my-graduation-plans',
        '/my-graduation-plans/507f1f77bcf86cd799439011',
        '/my-exit-exams',
        '/my-exit-exams/507f1f77bcf86cd799439011',
      ]) {
        const matches = matchRoutes(routes, url);
        const guard = matches.find((m) => m.route.element?.props.roles)?.route.element.props;
        assert.deepEqual(guard.roles, ['STUDENT']);
        assert.deepEqual(guard.studentTypes, ['ADVISING']);
      }
      for (const url of ['/graduation-plans', '/exit-exams']) {
        const guard = matchRoutes(routes, url).find((m) => m.route.element?.props.roles)?.route
          .element.props;
        assert.equal(guard.roles.includes('STUDENT'), false);
      }
    },
  );

  await t.test(
    'REQ-114/115: navigation exposes both student pages only to Advising Students',
    async () => {
      const { getNavigation } = await server.ssrLoadModule('/src/constants/navigation.js');
      for (const studentType of ['NORMAL', 'ADVISING']) {
        const paths = getNavigation({ role: 'STUDENT', studentProfile: { studentType } }).map(
          (item) => item.path,
        );
        assert.equal(paths.includes('/my-graduation-plans'), studentType === 'ADVISING');
        assert.equal(paths.includes('/my-exit-exams'), studentType === 'ADVISING');
      }
    },
  );

  await t.test(
    'REQ-114: accepted plan renders courses, terms and decision without mutation controls',
    async () => {
      const { default: PlanReview } = await server.ssrLoadModule(
        '/src/features/graduationPlans/components/PlanReview.jsx',
      );
      const snapshot = {
        submissionVersion: 2,
        submittedAt: '2026-11-05T10:00:00Z',
        terms: ['term'],
        items: [{ course: 'course', term: 'term' }],
        exitExamRequest: null,
        decision: 'APPROVED',
        responseNote: 'Approved within one year',
        decidedAt: '2026-11-05T11:00:00Z',
      };
      const plan = {
        _id: 'plan',
        status: 'ACCEPTED',
        version: 3,
        ...snapshot,
        reviews: [snapshot],
        studentDetails: { fullName: 'Student', studentProfile: { studentId: '65-7102' } },
        advisorDetails: { fullName: 'Advisor', email: 'advisor@guc.edu.eg' },
        courseDetails: [
          { _id: 'course', code: 'CSEN 901', name: 'Computer Vision', creditHours: 4 },
        ],
        termDetails: [{ _id: 'term', season: 'WINTER', academicYear: '2026/2027' }],
        exitExamDetails: [],
      };
      const html = renderToStaticMarkup(
        createElement(
          MemoryRouter,
          null,
          createElement(PlanReview, { plan, isCoordinator: false }),
        ),
      );
      for (const text of [
        'CSEN 901',
        'Computer Vision',
        'Winter 2026/2027',
        'Approved within one year',
      ])
        assert.ok(html.includes(text));
      for (const control of [
        '<button',
        '<input',
        '<textarea',
        'Save draft',
        'Request exit exam',
        'Accept plan',
        'Reject plan',
      ])
        assert.equal(html.includes(control), false);
    },
  );

  await t.test(
    'REQ-115: each exit status renders its response without request/decision controls',
    async () => {
      const { StudentExitExamDetails } = await server.ssrLoadModule(
        '/src/features/graduationPlans/pages/MyExitExamsPage.jsx',
      );
      for (const status of ['PENDING', 'APPROVED', 'REJECTED']) {
        const responseNote = status === 'PENDING' ? null : `Coordinator ${status} note`;
        const request = {
          status,
          responseNote,
          course: { code: 'CSEN 901', name: 'Computer Vision' },
          advisor: { fullName: 'Advisor' },
          terms: [{ season: 'WINTER', academicYear: '2026/2027' }],
          reason: 'Submitted for student',
        };
        const html = renderToStaticMarkup(
          createElement(MemoryRouter, null, createElement(StudentExitExamDetails, { request })),
        );
        assert.ok(html.includes(responseNote ?? 'Awaiting Coordinator response'));
        assert.ok(html.includes('/my-exit-exams'));
        for (const control of [
          '<button',
          '<input',
          '<textarea',
          'Confirm decision',
          'Request exit exam',
        ])
          assert.equal(html.includes(control), false);
      }
    },
  );
});
