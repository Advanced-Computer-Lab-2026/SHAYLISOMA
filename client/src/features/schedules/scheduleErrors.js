// REQ-31/32: the API answers 403 for a student's own schedule that exists but isn't visible yet
// (an advising draft, or one still being checked). That is a normal stage, not an error.
export const isScheduleNotReady = (error) => error?.status === 403;
