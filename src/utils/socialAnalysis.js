/** Shared, browser-local set and multiset algorithms for FollowDrop. */
export function normalizeUsername(value, platform = 'instagram') {
  if (typeof value !== 'string') return null;
  const username = value.trim().replace(/^@/, '');
  const pattern = platform === 'x' ? /^[A-Za-z0-9_]{1,15}$/ : /^[A-Za-z0-9._]{1,30}$/;
  return pattern.test(username) ? username.toLowerCase() : null;
}

/** A Set makes case-insensitive identity unique; preserve insertion order. */
export function usernameSet(values, platform = 'instagram') {
  const result = new Set();
  for (const value of values) {
    const name = normalizeUsername(value, platform);
    if (name !== null) result.add(name);
  }
  return result;
}

export function cleanUsernames(values) { return [...usernameSet(values)]; }
export function cleanXUsernames(values) { return [...usernameSet(values, 'x')]; }

function difference(a, b) { return [...a].filter(name => !b.has(name)); }
function intersection(a, b) { return [...a].filter(name => b.has(name)); }

/** Earlier minus later and later minus earlier. No input arrays are mutated. */
export function compareFollowers(oldFollowers, newFollowers, platform = 'instagram') {
  const oldSet = usernameSet(oldFollowers, platform);
  const newSet = usernameSet(newFollowers, platform);
  return { unfollowed: difference(oldSet, newSet), newFollowers: difference(newSet, oldSet) };
}

/** The two directed differences and the intersection of follower and following sets. */
export function getRelationshipInsights(followers, following, platform = 'instagram') {
  const f = usernameSet(followers, platform);
  const g = usernameSet(following, platform);
  return { notFollowingYouBack: difference(g, f), youDoNotFollowBack: difference(f, g), mutuals: intersection(f, g) };
}

/** A multiset stores a multiplicity per username, once per distinct input list. */
function countSets(sets) {
  const counts = new Map();
  for (const set of sets) {
    for (const name of set) {
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  return counts;
}

export function frequencyMultiset(lists, platform = 'instagram') {
  function* normalizedSets() {
    for (const list of lists) yield usernameSet(list, platform);
  }
  return countSets(normalizedSets());
}

function rankedFrequency(counts, total) {
  return [...counts].map(([username, count]) => ({username, count, total}))
    .sort((a, b) => b.count - a.count || (a.username < b.username ? -1 : a.username > b.username ? 1 : 0));
}

/** Jaccard similarity = intersection size / union size; undefined for two empty lists. */
function overlapSets(a, b) {
  let shared = 0;
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  for (const name of small) if (large.has(name)) shared++;
  const union = a.size + b.size - shared;
  return { shared, union, similarity: union === 0 ? null : shared / union };
}
export function audienceOverlap(a, b, platform = 'instagram') {
  return overlapSets(usernameSet(a, platform), usernameSet(b, platform));
}

/** Compare lists of the same platform and direction, with one list per source. */
export function analyzeSharedConnections(lists, platform = 'instagram') {
  const sets = lists.map(list => usernameSet(list, platform));
  const frequency = rankedFrequency(countSets(sets), sets.length);
  const overlaps = [];
  for (let i = 0; i < sets.length; i++) {
    for (let j = i + 1; j < sets.length; j++) {
      overlaps.push({ first: i, second: j, ...overlapSets(sets[i], sets[j]) });
    }
  }
  return { frequency, overlaps, listSizes: sets.map(set => set.size) };
}

/** Observed persistence, not continuous following or a prediction. */
export function analyzePersistence(snapshots, platform = 'instagram') {
  return rankedFrequency(frequencyMultiset(snapshots, platform), snapshots.length);
}

/** Text lists are explicitly normalized input, not raw social media archive parsing. */
export function parseUsernameList(text, platform = 'instagram') {
  const tokens = text.split(/[\s,]+/).filter(Boolean);
  const invalid = tokens.filter(token => normalizeUsername(token, platform) === null);
  return { usernames: [...usernameSet(tokens, platform)], invalid, tokenCount: tokens.length };
}
