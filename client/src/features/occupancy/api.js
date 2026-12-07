import http from '../../api/http';

export function getOccupancy() {
  return http.get('/seat-occupancy', { cache: false });
}
