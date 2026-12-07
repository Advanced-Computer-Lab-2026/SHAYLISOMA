import http from '../../api/http';

export function getDemandHeatmapMetadata() {
  return http.get('/demand-heatmap', { cache: false });
}
