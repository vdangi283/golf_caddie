export const METERS_TO_YARDS = 1.0936133;

export function distanceYards(a, b) {
  if (![a, b].every(p => p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180)) return NaN;
  const R = 6371000;
  const toRad = value => value * Math.PI / 180;
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  // Floating-point rounding can push h outside [0, 1] near antipodal points.
  return 2 * R * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h)))) * METERS_TO_YARDS;
}

export function interpolateGeo(a, b, fraction) {
  const delta = ((b.lng - a.lng + 540) % 360) - 180;
  const lng = a.lng + delta * fraction;
  return {lat: a.lat + (b.lat - a.lat) * fraction, lng: lng > 180 || lng < -180 ? ((lng + 180) % 360 + 360) % 360 - 180 : lng};
}

export function elevationPlayingAdjustmentYards(deltaMeters) {
  // Common caddie approximation: about one playing yard per yard of vertical change.
  return deltaMeters * METERS_TO_YARDS;
}
