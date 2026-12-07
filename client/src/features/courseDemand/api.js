import http from '../../api/http';

export function getCourseDemand() {
  return http.get('/course-demand', { cache: false });
}
