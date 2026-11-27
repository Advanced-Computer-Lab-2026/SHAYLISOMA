// REQ-109: read-only evidence. The decision service rechecks the current eligibility rules.
export function exitAcademicEvidence(request, transcript, options) {
  const courseId = request.course?._id;
  const history = transcript.loading || transcript.error ? undefined : transcript.data?.results;
  const results = Array.isArray(history) ? history : [];
  const completeHistory =
    Array.isArray(history) && results.every((result) => result.course?._id && result.status);
  const attempts = courseId ? results.filter((result) => result.course?._id === courseId) : [];
  const course =
    attempts[0]?.course ??
    transcript.data?.remainingCourses?.find((entry) => entry._id === courseId);
  const failed = attempts.find((result) => result.status === 'FAILED');
  const passedIds = new Set(
    results.filter((result) => result.status === 'PASSED').map((result) => result.course?._id),
  );
  const unresolved = new Set(
    results
      .filter((result) => result.status === 'FAILED' && !passedIds.has(result.course?._id))
      .map((result) => result.course?._id),
  );
  const oneFailure =
    completeHistory && courseId ? unresolved.size === 1 && unresolved.has(courseId) : null;
  const inProgress = attempts.some((result) => result.status === 'IN_PROGRESS');
  const major = transcript.data?.student?.studentProfile?.major;
  const terms = (request.terms ?? []).map((term) =>
    term && typeof term === 'object' ? term : null,
  );
  const datesVerified = terms.every(
    (term) => term?._id && term.season && Number.isFinite(Date.parse(term.startDate)),
  );
  let horizon = null;
  if (datesVerified) {
    const dates = terms.map((term) => Date.parse(term.startDate)).sort((a, b) => a - b);
    const anniversary = new Date(dates[0]);
    anniversary.setUTCFullYear(anniversary.getUTCFullYear() + 1);
    horizon =
      terms.length === 3 &&
      new Set(terms.map((term) => term._id)).size === 3 &&
      ['WINTER', 'SPRING', 'SUMMER'].every((season) =>
        terms.some((term) => term.season === season),
      ) &&
      dates[2] < anniversary.getTime();
  }

  const availability = terms.map((term) => {
    if (!term?._id || !term.season)
      return { term, available: null, detail: 'Planning term details are missing.' };
    if (!Array.isArray(course?.offeringSeasons)) {
      return { term, available: null, detail: 'Catalogue offering seasons are unavailable.' };
    }
    if (!course.offeringSeasons.includes(term.season)) {
      return {
        term,
        available: false,
        detail: 'This term is outside the course’s catalogue offering seasons.',
      };
    }
    if (options.loading)
      return { term, available: null, detail: 'Checking current-term advising data.' };
    if (options.error)
      return { term, available: null, detail: 'The current-term offering lookup failed.' };
    if (
      term._id === options.data?.term?._id &&
      options.data?.slots?.some(
        (slot) =>
          slot.course?._id === courseId &&
          slot.offering?.term === term._id &&
          slot.offering?.isPublished === true,
      )
    ) {
      return { term, available: true, detail: 'Confirmed in current-term advising options.' };
    }
    return {
      term,
      available: null,
      detail:
        term._id === options.data?.term?._id
          ? 'Advising options show a filtered set of slots and cannot confirm absence.'
          : options.data?.term?._id
            ? 'The Coordinator’s advising options cover the current term only.'
            : 'No current-term offering evidence is available.',
    };
  });
  const noRepeat = availability.some((entry) => entry.available === true)
    ? false
    : horizon === true && availability.every((entry) => entry.available === false)
      ? true
      : null;
  const checks = [
    {
      label: 'Failed course identified',
      value: failed ? true : completeHistory && !!courseId ? false : null,
      detail: failed
        ? [
            failed.course.code,
            failed.course.name,
            failed.grade && 'Grade ' + failed.grade,
            Number.isFinite(failed.creditHours ?? course.creditHours)
              ? (failed.creditHours ?? course.creditHours) + ' credits'
              : null,
          ]
            .filter(Boolean)
            .join(' · ')
        : 'A failed attempt for the requested course must appear in the transcript.',
    },
    {
      label: 'Exactly one unresolved failure matches this request',
      value: oneFailure,
      detail: completeHistory
        ? unresolved.size +
          ' distinct unresolved ' +
          (unresolved.size === 1 ? 'failure' : 'failures') +
          ' in the transcript.'
        : 'Complete course identities and transcript results are required for this count.',
    },
    {
      label: 'Course belongs to the student’s major',
      value: major && Array.isArray(course?.majors) ? course.majors.includes(major) : null,
      detail: major
        ? 'Catalogue membership for ' + major + '.'
        : 'Student major or catalogue details are unavailable.',
    },
    {
      label: 'No in-progress attempt for this course',
      value: inProgress ? false : completeHistory && !!courseId ? true : null,
      detail: inProgress
        ? 'Wait for the final result of the current attempt.'
        : 'Based on the current transcript.',
    },
    {
      label: 'Three requested planning terms within one year',
      value: horizon,
      detail:
        'Checks the dates on this request. The server checks the current planning horizon at approval.',
    },
    {
      label: 'No eligible published repeat in the planning terms',
      value: noRepeat,
      detail:
        noRepeat === null
          ? 'At least one term lacks complete evidence. See the availability table.'
          : 'See the term evidence below.',
    },
  ];
  return { attempts, availability, checks };
}
