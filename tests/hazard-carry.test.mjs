import assert from 'node:assert/strict';
import {test} from 'node:test';
import {recommendClub} from '../js/caddie.js';

// Use a straight, yard-scaled projection to isolate hazard decisions.
const clubs = [
  {name: 'Driver', carry: 170, total: 190},
  {name: 'Iron', carry: 90, total: 100},
  {name: 'Wedge', carry: 45, total: 50}
];

function recommend(lo, hi, remainingYards = 200) {
  return recommendClub({
    remainingYards, clubs,
    from: {x: 0, y: 0}, pin: {x: remainingYards, y: 0},
    hazards: lo === null ? [] : [{name: 'water', poly: [[lo,-10],[hi,-10],[hi,10],[lo,10]]}],
    projectAlongShot: fraction => ({x: fraction * remainingYards, y: 0})
  });
}

test('unobstructed long shot uses longest club', () => {
  assert.equal(recommend(null, null).club.name, 'Driver');
});

test('sufficient carry clears intervening hazard', () => {
  const result = recommend(70, 120);
  assert.equal(result.club.name, 'Driver');
  assert.match(result.reason, /clears/);
});

test('hazard in rollout leads to layup', () => {
  const result = recommend(155, 178);
  assert.equal(result.club.name, 'Iron');
  assert.match(result.reason, /Lay up/);
});

test('landing too close to hazard does not count as safe', () => {
  assert.equal(recommend(161, 168).club.name, 'Iron');
});

test('hazard containing starting point is flagged', () => {
  assert.match(recommend(-5, 20).reason, /Hazard crosses/);
});

test('green approach can carry a hazard', () => {
  const result = recommend(110, 130, 150);
  assert.equal(result.club.name, 'Driver');
  assert.match(result.reason, /clears/);
});

test('hazard at target forces shorter approach', () => {
  assert.equal(recommend(149, 155, 150).club.name, 'Iron');
});
test('chooses next shortest safe approach club rather than driver', () => {
  const result = recommendClub({
    remainingYards: 150,
    clubs: [{name:'Short iron',carry:149,total:150},{name:'Mid iron',carry:155,total:165},{name:'Driver',carry:210,total:230}],
    from:{x:0,y:0},pin:{x:150,y:0},
    hazards:[{name:'water',poly:[[140,-10],[144.5,-10],[144.5,10],[140,10]]}],
    projectAlongShot:f=>({x:150*f,y:0})
  });
  assert.equal(result.club.name,'Mid iron');
});
