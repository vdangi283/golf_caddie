import { recommendClub, shotCrossesPolygon } from '../js/caddie.js';
import { distanceYards } from '../js/distance.js';

const from = {x: 0, y: 0};
const pin = {x: 100, y: 0};
const wedge = {name: 'Wedge', carry: 30, total: 40};
const iron = {name: 'Iron', carry: 100, total: 110};
const hazard = {poly: [[60,-5],[80,-5],[80,5],[60,5]]};
const base = {remainingYards: 100, clubs: [wedge, iron], from, pin,
  hazards: [], projectAlongShot: fraction => ({x: 100 * fraction, y: 0})};
function check(condition, message) {
  if (!condition) throw new Error(message);
}
check(recommendClub(base).club === iron, 'Clear approach');
const layup = recommendClub({...base, hazards: [hazard]});
check(layup.club === wedge && layup.reason.includes('Lay up'), 'Hazard layup');
check(recommendClub({...base, clubs: []}).club === null, 'Empty bag');
check(recommendClub({...base, remainingYards: 0}).club === null, 'At target');
check(recommendClub({...base, remainingYards: -1}).club === null, 'Invalid distance');
check(recommendClub({...base, clubs: [{carry: 100, total: 20}, wedge]}).club === wedge, 'Invalid club ignored');
check(shotCrossesPolygon(from, pin, hazard.poly), 'Crossing detected');
check(!shotCrossesPolygon(from, {x:40,y:0}, hazard.poly), 'Clear layup');
check(distanceYards({lat:0,lng:0}, {lat:0,lng:0}) === 0, 'Zero distance');
check(Number.isFinite(distanceYards({lat:48.1,lng:0}, {lat:-48.1,lng:180})), 'Antipodal distance');
console.log('10 smoke checks passed');
