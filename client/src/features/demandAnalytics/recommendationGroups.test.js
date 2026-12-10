import assert from 'node:assert/strict';
import test from 'node:test';
import { groupRecommendations } from './recommendationGroups.js';

const winter = { _id: 'winter' };
const spring = { _id: 'spring' };
const course = { _id: 'course', code: 'CSEN 9801', name: 'Applied Machine Learning' };

test('groups components without changing their preview inputs, values, or priority', () => {
  const items = ['LECTURE', 'TUTORIAL', 'LAB'].map((component, i) => ({
    course,
    offering: 'offering',
    kind: 'expand',
    priority: 'High',
    component,
    additionalSeats: i + 1,
  }));
  const groups = groupRecommendations(items, 'machine', winter);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].term, winter);
  assert.deepEqual(groups[0].items, items);
  groups[0].items.forEach((item, i) => assert.equal(item, items[i]));
});

test('keeps different terms, types, priorities and teaching times separate', () => {
  const forecast = { course, kind: 'forecast', priority: 'High', component: 'LECTURE' };
  const time = { kind: 'time', priority: 'Low', day: 'MON', startTime: '10:00', endTime: '11:30' };
  const items = [
    { ...forecast, term: spring },
    { ...forecast, term: winter },
    { ...forecast, term: spring, priority: 'Medium' },
    { ...forecast, kind: 'review' },
    time,
    { ...time, day: 'TUE' },
  ];
  assert.deepEqual(
    groupRecommendations(items, 'csen 9801', winter).flatMap(({ items }) => items),
    items.slice(0, -2),
  );
  assert.equal(groupRecommendations(items, '', winter).length, items.length);
  assert.deepEqual(groupRecommendations(items, 'no matching course', winter), []);
});
