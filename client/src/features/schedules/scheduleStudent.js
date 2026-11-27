export function schedulingStatusLabel(status) {
  if (status === 'READY_FOR_STUDENT_REVIEW') return 'With Student';
  if (status === 'PENDING_APPROVAL') return 'Awaiting Approval';
  return undefined;
}

export function studentScheduleDetails(student) {
  const profile = student.studentProfile;
  return [
    profile?.studentId,
    profile?.major,
    profile?.currentSemester && 'Semester ' + profile.currentSemester,
  ]
    .filter(Boolean)
    .join(' \u00b7 ');
}
