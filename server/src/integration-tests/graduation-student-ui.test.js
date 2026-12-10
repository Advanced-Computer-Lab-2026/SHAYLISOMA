import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { PassThrough } from 'node:stream';
import { ThemeProvider } from '@mui/material/styles';
import { renderToPipeableStream, renderToStaticMarkup } from 'react-dom/server';
import {
  createMemoryRouter,
  createRoutesFromElements,
  matchRoutes,
  MemoryRouter,
  RouterProvider,
} from 'react-router-dom';
import { createServer } from 'vite';

// REQ-114/115: inspect the real route tree and server-render read-only views without API/DB calls.
test('graduation student UI and route guards', async (t) => {
  const clientRoot = fileURLToPath(new URL('../../../client/', import.meta.url));
  // Keep the SSR optimizer from invalidating the running dev server?s browser dependencies.
  const temp = resolve(tmpdir());
  const cacheDir = await mkdtemp(join(temp, 'advisa-graduation-ui-'));
  const server = await createServer({
    cacheDir,
    root: clientRoot,
    configFile: `${clientRoot}/vite.config.js`,
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  });
  t.after(async () => {
    await server.close();
    if (dirname(cacheDir) === temp && basename(cacheDir).startsWith('advisa-graduation-ui-'))
      await rm(cacheDir, { recursive: true, force: true });
  });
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
  await t.test(
    'delegated plan opens the real editor with the reduced recipient options payload',
    async (subtest) => {
      const id = '507f1f77bcf86cd799439011';
      const path = '/graduation-plans/' + id;
      const { theme } = await server.ssrLoadModule('/src/theme/theme.js');
      const { AuthContext } = await server.ssrLoadModule('/src/context/authContext.js');
      const { default: http } = await server.ssrLoadModule('/src/api/http.js');
      const { notificationAction } = await server.ssrLoadModule(
        '/src/features/notifications/notificationLinks.js',
      );
      const student = { _id: 'student', fullName: 'Case student', studentProfile: { major: 'CS' } };
      const term = {
        _id: 'term',
        season: 'WINTER',
        academicYear: '2026/2027',
        startDate: '2026-09-01',
        endDate: '2027-01-31',
      };
      const course = {
        _id: 'course',
        code: 'CSEN 102',
        name: 'Computer Science',
        creditHours: 4,
        majors: ['CS'],
        offeringSeasons: ['WINTER'],
        type: 'CORE',
      };
      const plan = {
        _id: id,
        student: student._id,
        status: 'DRAFT',
        delegated: true,
        version: 2,
        reviews: [],
        items: [{ course: course._id, term: term._id }],
        terms: [term._id],
        studentDetails: { fullName: student.fullName, studentProfile: { studentId: '65-7102' } },
      };
      const options = {
        student,
        terms: [term],
        courses: [course],
        results: [],
        requiredCodes: [course.code],
        electiveSlots: 4,
        exitRequests: [],
        offerings: [{ course: course._id, term: term._id, isPublished: true }],
      };
      const requests = [];
      const replies = {
        [path]: plan,
        [path + '/delegated-options']: options,
        ['/graduation-plans/options/' + student._id]: options,
        '/advisor-workload/me/delegations': [
          {
            _id: 'grant',
            source: id,
            kind: 'GRADUATION_DRAFT',
            status: 'ACTIVE',
            canOpenCase: true,
            expiresAt: '2026-12-14T11:00Z',
          },
        ],
        '/advisor-workload/relief-requests': [],
        '/advisor-workload/delegation-history': [],
      };
      subtest.mock.method(http, 'get', (url) => {
        requests.push(url);
        return { __cachedEnvelope: { data: replies[url] } };
      });
      // Use the app route tree, including its real lazy imports, shell and advising guard.
      const render = (entry) =>
        new Promise((resolveRender, reject) => {
          const sink = new PassThrough();
          let html = '';
          sink.setEncoding('utf8');
          sink.on('data', (part) => {
            html += part;
          });
          sink.on('end', () => resolveRender(html));
          sink.on('error', reject);
          const stream = renderToPipeableStream(
            createElement(
              ThemeProvider,
              { theme },
              createElement(
                AuthContext.Provider,
                {
                  value: {
                    status: 'authenticated',
                    user: {
                      role: 'ADVISOR',
                      fullName: 'Coverage recipient',
                      advisorProfile: { isInAdvisingSystem: true },
                    },
                  },
                },
                createElement(RouterProvider, {
                  router: createMemoryRouter([{ path: '*', element: createElement(AppRoutes) }], {
                    initialEntries: [entry],
                  }),
                }),
              ),
            ),
            { onAllReady: () => stream.pipe(sink), onError: reject },
          );
        });
      const work = await render('/delegated-work?delegation=grant');
      assert.ok(work.includes(path + '?from=delegated'));
      assert.equal(
        notificationAction('/delegated-work?delegation=grant', 'DELEGATOR_APPROVED'),
        'Review Active Delegation',
      );
      requests.length = 0;
      const html = await render(path + '?from=delegated');
      assert.deepEqual(
        requests.filter((url) => url.startsWith('/graduation-plans')),
        [path, path + '/delegated-options'],
      );
      for (const text of [
        'temporary delegation',
        'Case student',
        'CSEN 102',
        '65-7102',
        'Save draft',
        'Submit to Coordinator',
        '/delegated-work',
      ])
        assert.ok(html.includes(text), text);
      for (const control of ['Delete draft', 'Request an exit exam', 'Authorize draft coverage'])
        assert.ok(!html.includes(control), control);
      replies[path + '/delegated-options'] = null;
      const failure = await render(path + '?from=delegated');
      assert.ok(failure.includes('Graduation plan unavailable'));
      assert.ok(failure.includes('/delegated-work'));
      replies[path] = { ...plan, delegated: false };
      requests.length = 0;
      const normal = await render(path);
      assert.ok(normal.includes('Save draft'));
      assert.ok(normal.includes('Delete draft'));
      assert.ok(!normal.includes('temporary delegation'));
      assert.deepEqual(
        requests.filter((url) => url.startsWith('/graduation-plans')),
        [path, '/graduation-plans/options/' + student._id, path + '/coverage'],
      );
    },
  );
});
