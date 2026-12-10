import assert from 'node:assert/strict';
import test from 'node:test';
import {
  normalizeUsername, usernameSet, cleanUsernames, cleanXUsernames,
  compareFollowers, getRelationshipInsights, frequencyMultiset,
  audienceOverlap, analyzeSharedConnections, analyzePersistence, parseUsernameList,
} from '../src/utils/socialAnalysis.js';

const a = ['Alex', 'Sarah', 'John', '@ALEX'];
const b = ['alex', 'Sarah', 'Emma'];
const c = ['Alex', 'Michael', 'John'];
const expected = [
  {username: 'alex', count: 3, total: 3},
  {username: 'john', count: 2, total: 3},
  {username: 'sarah', count: 2, total: 3},
  {username: 'emma', count: 1, total: 3},
  {username: 'michael', count: 1, total: 3},
];

test('canonical usernames: @ prefix, trim, case, punctuation, invalid values', () => {
  assert.equal(normalizeUsername(' @AlEx '), 'alex');
  assert.equal(normalizeUsername('alex.smith'), 'alex.smith');
  assert.equal(normalizeUsername('alex.smith', 'x'), null);
  assert.equal(normalizeUsername('bad@name'), null);
  assert.equal(normalizeUsername(null), null);
  assert.deepEqual(cleanUsernames(['A', 'a', '@a', 'B', 'bad name', '', 'ALEx']), ['a', 'b', 'alex']);
  assert.deepEqual(cleanXUsernames(['A_B', 'a_b', 'a.b', 'a'.repeat(16), '@C']), ['a_b', 'c']);
});
test('existing relationship operation: both directed differences and intersection', () => {
  assert.deepEqual(getRelationshipInsights(a, b), {notFollowingYouBack: ['emma'], youDoNotFollowBack: ['john'], mutuals: ['alex', 'sarah']});
  assert.deepEqual(getRelationshipInsights([], b), {notFollowingYouBack: ['alex', 'sarah', 'emma'], youDoNotFollowBack: [], mutuals: []});
  assert.deepEqual(getRelationshipInsights(a, []), {notFollowingYouBack: [], youDoNotFollowBack: ['alex', 'sarah', 'john'], mutuals: []});
  assert.deepEqual(getRelationshipInsights(['A.b','A_b'], ['a_b'], 'x'), {notFollowingYouBack: [], youDoNotFollowBack: [], mutuals: ['a_b']});
});
test('existing change operation: old minus new, new minus old; input remains unchanged', () => {
  assert.deepEqual(compareFollowers(a, b), {unfollowed: ['john'], newFollowers: ['emma']});
  assert.deepEqual(compareFollowers(['ALex', '@alex'], ['alex']), {unfollowed: [], newFollowers: []});
  assert.deepEqual(compareFollowers([], a), {unfollowed: [], newFollowers: ['alex', 'sarah', 'john']});
  assert.deepEqual(compareFollowers(a, []), {unfollowed: ['alex', 'sarah', 'john'], newFollowers: []});
  assert.deepEqual(a, ['Alex', 'Sarah', 'John', '@ALEX']);
});
test('multiset counts each username once per list, not once per duplicate token', () => {
  assert.deepEqual(Object.fromEntries(frequencyMultiset([a, b, c])), {alex: 3, sarah: 2, john: 2, emma: 1, michael: 1});
  assert.equal(frequencyMultiset([['A', '@a', 'a'], ['a']]).get('a'), 2);
  assert.equal(frequencyMultiset([]).size, 0);
  assert.deepEqual(Object.fromEntries(frequencyMultiset([[], ['A']])), {a: 1});
});
test('exact Jaccard overlap and edge cases', () => {
  assert.deepEqual(audienceOverlap(a, b), {shared: 2, union: 4, similarity: .5});
  assert.deepEqual(audienceOverlap(['a'], ['A']), {shared: 1, union: 1, similarity: 1});
  assert.deepEqual(audienceOverlap([], ['a']), {shared: 0, union: 1, similarity: 0});
  assert.deepEqual(audienceOverlap(['a'], ['b']), {shared: 0, union: 2, similarity: 0});
  assert.deepEqual(audienceOverlap([], []), {shared: 0, union: 0, similarity: null});
});
test('shared connection ranks, deterministic ties, and all pairwise overlaps', () => {
  const result = analyzeSharedConnections([a, b, c]);
  assert.deepEqual(result.frequency, expected);
  assert.deepEqual(result.listSizes, [3, 3, 3]);
  assert.deepEqual(result.overlaps, [
    {first: 0, second: 1, shared: 2, union: 4, similarity: .5},
    {first: 0, second: 2, shared: 2, union: 4, similarity: .5},
    {first: 1, second: 2, shared: 1, union: 5, similarity: .2},
  ]);
});
test('persistence denominator includes observed empty snapshots, not elapsed time', () => {
  assert.deepEqual(analyzePersistence([a, b, c]), expected);
  assert.deepEqual(analyzePersistence([['A','a'], [], ['a']]), [{username:'a', count:2, total:3}]);
  assert.deepEqual(analyzePersistence([[], []]), []);
});
test('manual list parser: valid tokens, invalid tokens, blank list', () => {
  assert.deepEqual(parseUsernameList(' Alex, @ALEX\nSarah\tJohn '), {usernames: ['alex', 'sarah', 'john'], invalid: [], tokenCount: 4});
  assert.deepEqual(parseUsernameList('https://example.com A.b', 'x'), {usernames: [], invalid: ['https://example.com', 'A.b'], tokenCount: 2});
  assert.deepEqual(parseUsernameList(' , \n'), {usernames: [], invalid: [], tokenCount: 0});
});
test('large synthetic lists: exact results without nested membership scans', () => {
  const n = 50_000;
  const first = Array.from({length:n}, (_,i) => `user${i}`);
  const second = Array.from({length:n}, (_,i) => `user${i+n/2}`);
  const changes = compareFollowers(first, second);
  assert.equal(changes.unfollowed.length, n/2);
  assert.equal(changes.newFollowers.length, n/2);
  assert.deepEqual(audienceOverlap(first, second), {shared:n/2, union:n*1.5, similarity:1/3});
  const freq = frequencyMultiset([first, second]);
  assert.equal(freq.size, n*1.5);
  assert.equal(freq.get('user25000'), 2);
  assert.equal(usernameSet(first).size, n);
});
