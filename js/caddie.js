export function pointInPolygon(point, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    const hit = ((yi > point.y) !== (yj > point.y)) &&
      (point.x < (xj - xi) * (point.y - yi) / ((yj - yi) || Number.EPSILON) + xi);
    if (hit) inside = !inside;
  }
  return inside;
}

function orientation(a, b, c) {
  return Math.sign((b.y - a.y) * (c.x - b.x) - (b.x - a.x) * (c.y - b.y));
}

function onSegment(a, b, c) {
  return b.x <= Math.max(a.x, c.x) && b.x >= Math.min(a.x, c.x) &&
    b.y <= Math.max(a.y, c.y) && b.y >= Math.min(a.y, c.y);
}

function segmentsIntersect(p1, q1, p2, q2) {
  const o1 = orientation(p1, q1, p2), o2 = orientation(p1, q1, q2);
  const o3 = orientation(p2, q2, p1), o4 = orientation(p2, q2, q1);
  if (o1 * o2 < 0 && o3 * o4 < 0) return true;
  if (o1 === 0 && onSegment(p1, p2, q1)) return true;
  if (o2 === 0 && onSegment(p1, q2, q1)) return true;
  if (o3 === 0 && onSegment(p2, p1, q2)) return true;
  if (o4 === 0 && onSegment(p2, q1, q2)) return true;
  return false;
}

export function shotCrossesPolygon(from, to, polygon) {
  if (polygon.length < 3) return false;
  if (pointInPolygon(from, polygon) || pointInPolygon(to, polygon)) return true;
  for (let i = 0; i < polygon.length; i++) {
    const a = {x: polygon[i][0], y: polygon[i][1]};
    const b = {x: polygon[(i + 1) % polygon.length][0], y: polygon[(i + 1) % polygon.length][1]};
    if (segmentsIntersect(from, to, a, b)) return true;
  }
  return false;
}

// A hazard can be flown over only when the estimated landing and roll clear it.
const CLEARANCE_YARDS = 5;

function shotRisk({from, target, travel, club, hazards, remainingYards, projectAlongShot}) {
  const landing = projectAlongShot(Math.max(0, Math.min(club.carry, travel) - CLEARANCE_YARDS) / remainingYards);
  let clearsHazard = false;
  for (const hazard of hazards) {
    if (!shotCrossesPolygon(from, target, hazard.poly)) continue;
    // A starting point in a hazard needs a recovery shot, not a normal carry estimate.
    if (shotCrossesPolygon(from, from, hazard.poly) || shotCrossesPolygon(landing, target, hazard.poly)) {
      return {risky: true, clearsHazard: false};
    }
    clearsHazard = true;
  }
  return {risky: false, clearsHazard};
}

export function recommendClub({remainingYards, clubs, from, pin, hazards, projectAlongShot}) {
  if (!Number.isFinite(remainingYards) || remainingYards < 0) {
    return {club: null, target: from, reason: 'Invalid remaining distance.'};
  }
  if (remainingYards === 0) {
    return {club: null, target: pin, reason: 'Already at the target.'};
  }
  if (clubs.length === 0) {
    return {club: null, target: from, reason: 'Add a club before requesting a recommendation.'};
  }

  const validClubs = clubs.filter(c => c && Number.isFinite(c.carry) &&
    Number.isFinite(c.total) && c.carry > 0 && c.total >= c.carry);
  if (validClubs.length === 0) {
    return {club: null, target: from, reason: 'Add a club with valid carry and total distances.'};
  }
  const ascending = [...validClubs].sort((a,b) => a.total - b.total);
  const descending = [...validClubs].sort((a,b) => b.total - a.total);

  // If the green is reachable, prefer the shortest club whose carry covers it.
  for (const greenClub of ascending) {
    if (greenClub.carry < remainingYards - 1) continue;
    const risk = shotRisk({from, target: pin, travel: remainingYards, club: greenClub, hazards, remainingYards, projectAlongShot});
    if (!risk.risky) return {club: greenClub, target: pin, reason: risk.clearsHazard
      ? 'Estimated carry clears the mapped hazard by at least 5 yd.' : ''};
  }

  // If carry alone cannot reach the pin, prefer the shortest safe club
  // whose total distance can reach it before considering shorter layups.
  for (const club of ascending) {
    if (club.total < remainingYards) continue;
    const risk = shotRisk({from, target: pin, travel: remainingYards, club, hazards, remainingYards, projectAlongShot});
    if (!risk.risky) return {club, target: pin, reason: risk.clearsHazard
      ? 'Estimated carry clears the mapped hazard by at least 5 yd.' : 'Estimated rollout reaches the target.'};
  }

  // Otherwise evaluate the flight and rollout separately for each club.
  for (const club of descending) {
    const travel = Math.min(club.total, remainingYards);
    const target = projectAlongShot(travel / remainingYards);
    const risk = shotRisk({from, target, travel, club, hazards, remainingYards, projectAlongShot});
    if (!risk.risky) return {club, target, reason: risk.clearsHazard
      ? 'Estimated carry clears the mapped hazard by at least 5 yd.'
      : travel < remainingYards && hazards.some(h => shotCrossesPolygon(from, pin, h.poly))
        ? 'Lay up short of the hazard.' : ''};
  }

  // No modeled direct shot is safe; do not display a misleading club or target.
  return {
    club: null,
    target: from,
    reason: 'Hazard crosses the direct line. Consider a safer aim point.'
  };
}
