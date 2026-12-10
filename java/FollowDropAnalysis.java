import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Author: David
 * Project: FollowDrop - Sets/Multisets in Social Media Following Analysis
 * Date: December 10, 2026
 * References:
 * [1] Antoniades, D., and Dovrolis, C. (2015). Co-evolutionary dynamics in
 *     social networks: a case study of Twitter. Computational Social Networks, 2, 14.
 *     https://link.springer.com/article/10.1186/s40649-015-0023-6
 *     Unfollow data: comparing follower sets from successive observations.
 * [2] Chamberlain, B. P., Levy-Kramer, J., Humby, C., and Deisenroth, M. P.
 *     (2018). Real-time community detection in full social networks on a laptop.
 *     PLOS ONE, 13(1), e0188702.
 *     https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0188702
 *     Similarity metric: Jaccard similarity between sets of neighboring accounts.
 * [3] AlMahmoud, H., and AlKhalifa, S. (2018). TSim: a system for discovering
 *     similar users on Twitter. Journal of Big Data, 5, 39.
 *     https://link.springer.com/article/10.1186/s40537-018-0147-2
 *     Signal 1: scores account appearances across multiple relationship lists.
 *     This inspires a multiset representation; the paper does not claim to
 *     implement a multiset or FollowDrop's exact algorithm.
 * [4] Oracle. Java SE 21 API: HashSet and HashMap.
 *     https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/HashSet.html
 *     https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/HashMap.html
 *
 * An independent Java implementation of FollowDrop's analysis engine. Sets
 * represent unique account identities. A multiset uses a map from username to
 * multiplicity, allowing meaningful appearances across separate lists to count.
 * All input is local and voluntarily supplied; no network requests are made.
 *
 * Example input (one username per line, commas or whitespace also accepted):
 * followers.txt: Alex, Sarah, @ALEX, John
 * following.txt: alex, Emma, SARAH
 * java FollowDropAnalysis relationships followers.txt following.txt
 * Example output:
 * Mutual followers: [alex, sarah]
 * Not following you back: [emma]
 * You do not follow back: [john]
 *
 * Example input for shared connections:
 * a.txt: Alex, Sarah, John; b.txt: Alex, Sarah, Emma; c.txt: Alex, Michael, John
 * (Semicolons here separate files, not usernames.)
 * java FollowDropAnalysis shared a.txt b.txt c.txt
 * Example frequency output:
 * {@code @alex: 3/3 (100.00%)}
 * {@code @john: 2/3 (66.67%)}
 * {@code @sarah: 2/3 (66.67%)}
 * {@code @emma: 1/3 (33.33%)}
 * {@code @michael: 1/3 (33.33%)}
 * Lists 1/2 Jaccard similarity: 50.00% (2 shared, 4 unique).
 */
public class FollowDropAnalysis {
    /** Identifies which platform's username rules to use. */
    public enum Platform {
        /** Instagram username syntax. */ INSTAGRAM,
        /** Twitter/X username syntax. */ X
    }

    private static final Pattern INSTAGRAM_USERNAME = Pattern.compile("[A-Za-z0-9._]{1,30}");
    private static final Pattern X_USERNAME = Pattern.compile("[A-Za-z0-9_]{1,15}");

    /** Prevents instantiation of the static analysis engine. */
    private FollowDropAnalysis() { }

    /**
     * Normalizes a username to a case-insensitive identity.
     * @param value raw username (optional leading at sign)
     * @param platform selected social media platform
     * @return normalized username, or null if invalid
     */
    public static String normalizeUsername(String value, Platform platform) {
        if (value == null) return null;
        String name = value.trim();
        if (name.startsWith("@")) name = name.substring(1);
        Pattern pattern = platform == Platform.X ? X_USERNAME : INSTAGRAM_USERNAME;
        return pattern.matcher(name).matches() ? name.toLowerCase(Locale.ROOT) : null;
    }

    /**
     * Creates a hash-based set, removing duplicate and invalid usernames.
     * @param names collection of raw usernames
     * @param platform selected platform
     * @return unique normalized usernames in insertion order
     */
    public static Set<String> usernameSet(Collection<String> names, Platform platform) {
        // LinkedHashSet is a HashSet subclass that preserves display order.
        Set<String> result = new LinkedHashSet<>();
        for (String name : names) {
            String normalized = normalizeUsername(name, platform);
            if (normalized != null) result.add(normalized);
        }
        return result;
    }

    /**
     * Computes the set difference A minus B without changing either input.
     * @param a first set
     * @param b second set
     * @return elements belonging to A but not B
     */
    public static Set<String> difference(Set<String> a, Set<String> b) {
        Set<String> result = new LinkedHashSet<>(a);
        result.removeAll(b);
        return result;
    }

    /**
     * Computes the intersection of two sets without changing either input.
     * @param a first set
     * @param b second set
     * @return elements belonging to both sets
     */
    public static Set<String> intersection(Set<String> a, Set<String> b) {
        Set<String> result = new LinkedHashSet<>(a);
        result.retainAll(b);
        return result;
    }

    /**
     * Computes the union of two sets without changing either input.
     * @param a first set
     * @param b second set
     * @return all distinct elements from both sets
     */
    public static Set<String> union(Set<String> a, Set<String> b) {
        Set<String> result = new HashSet<>(a);
        result.addAll(b);
        return result;
    }

    /**
     * Returns mutual followers and both directions of nonreciprocal following.
     * @param followers accounts following the user
     * @param following accounts followed by the user
     * @param platform selected platform
     * @return map containing the three relationship categories
     */
    public static Map<String, Set<String>> relationshipInsights(Collection<String> followers,
            Collection<String> following, Platform platform) {
        Set<String> f = usernameSet(followers, platform);
        Set<String> g = usernameSet(following, platform);
        Map<String, Set<String>> result = new HashMap<>();
        result.put("mutuals", intersection(f, g));
        result.put("notFollowingYouBack", difference(g, f));
        result.put("youDoNotFollowBack", difference(f, g));
        return result;
    }

    /**
     * Detects follower changes between two observations of the same account.
     * @param earlier old follower list
     * @param later new follower list
     * @param platform selected platform
     * @return map containing missing and newly observed followers
     */
    public static Map<String, Set<String>> compareFollowers(Collection<String> earlier,
            Collection<String> later, Platform platform) {
        Set<String> oldSet = usernameSet(earlier, platform);
        Set<String> newSet = usernameSet(later, platform);
        Map<String, Set<String>> result = new HashMap<>();
        // Set differences reveal changes, not reasons for those changes [1].
        result.put("unfollowed", difference(oldSet, newSet));
        result.put("newFollowers", difference(newSet, oldSet));
        return result;
    }

    /**
     * Counts account appearances across independently supplied lists.
     * @param lists collection containing one list per source
     * @param platform selected platform
     * @return multiset represented by a username-to-multiplicity hash map
     */
    public static Map<String, Integer> frequencyMultiset(
            Collection<? extends Collection<String>> lists, Platform platform) {
        Map<String, Integer> multiset = new HashMap<>();
        for (Collection<String> list : lists) {
            // Deduplicate within a list; preserve repetition across lists [3].
            for (String name : usernameSet(list, platform)) {
                multiset.merge(name, 1, Integer::sum);
            }
        }
        return multiset;
    }

    /**
     * Ranks the multiset by frequency, breaking ties alphabetically.
     * @param counts username multiplicities
     * @return sorted entries, highest multiplicity first
     */
    public static List<Map.Entry<String, Integer>> rankFrequency(Map<String, Integer> counts) {
        List<Map.Entry<String, Integer>> entries = new ArrayList<>(counts.entrySet());
        entries.sort(Comparator.<Map.Entry<String, Integer>>comparingInt(Map.Entry::getValue)
                .reversed().thenComparing(Map.Entry::getKey));
        return entries;
    }

    /**
     * Calculates Jaccard similarity using the exact intersection and union [2].
     * @param a first set of usernames
     * @param b second set of usernames
     * @return value from 0 to 1, or NaN if both sets are empty
     */
    public static double jaccard(Set<String> a, Set<String> b) {
        int shared = sharedCount(a, b);
        long unionSize = (long) a.size() + b.size() - shared;
        return unionSize == 0 ? Double.NaN : (double) shared / unionSize;
    }

    /**
     * Counts the intersection without allocating another set.
     * @param a first set of usernames
     * @param b second set of usernames
     * @return number of shared usernames
     */
    private static int sharedCount(Set<String> a, Set<String> b) {
        Set<String> smaller = a.size() <= b.size() ? a : b;
        Set<String> larger = smaller == a ? b : a;
        int count = 0;
        // Iterate the smaller set and use hash-based membership in the larger.
        for (String name : smaller) if (larger.contains(name)) count++;
        return count;
    }

    /**
     * Counts observed follower presence across selected snapshots of one account.
     * @param snapshots follower lists from different observations of one account
     * @param platform selected platform
     * @return ranked multiset of follower appearances (not continuous presence)
     */
    public static List<Map.Entry<String, Integer>> persistence(
            Collection<? extends Collection<String>> snapshots, Platform platform) {
        return rankFrequency(frequencyMultiset(snapshots, platform));
    }

    /**
     * Reads a normalized plain-text username list and rejects invalid tokens.
     * @param path local text file path
     * @param platform selected platform
     * @return raw tokens from the file
     * @throws IOException if the file cannot be read
     * @throws IllegalArgumentException if a token is invalid
     */
    private static List<String> readList(String path, Platform platform) throws IOException {
        String text = new String(Files.readAllBytes(Paths.get(path)), StandardCharsets.UTF_8)
                .replaceFirst("^\\uFEFF", "").trim();
        List<String> names = new ArrayList<>();
        for (String token : text.split("[\\s,]+")) {
            if (token.isEmpty()) continue;
            if (normalizeUsername(token, platform) == null) {
                throw new IllegalArgumentException("Invalid username in " + path + ": " + token);
            }
            names.add(token);
        }
        return names;
    }

    /**
     * Displays relationship insights for two input lists.
     * @param followers follower usernames
     * @param following following usernames
     * @param platform selected platform
     */
    private static void printRelationships(Collection<String> followers, Collection<String> following,
            Platform platform) {
        Map<String, Set<String>> r = relationshipInsights(followers, following, platform);
        System.out.println("Mutual followers: " + r.get("mutuals"));
        System.out.println("Not following you back: " + r.get("notFollowingYouBack"));
        System.out.println("You do not follow back: " + r.get("youDoNotFollowBack"));
    }

    /**
     * Displays changes found by set difference.
     * @param earlier earlier observation
     * @param later later observation
     * @param platform selected platform
     */
    private static void printChanges(Collection<String> earlier, Collection<String> later, Platform platform) {
        Map<String, Set<String>> r = compareFollowers(earlier, later, platform);
        System.out.println("Missing followers (possible unfollows): " + r.get("unfollowed"));
        System.out.println("New followers: " + r.get("newFollowers"));
    }

    /**
     * Prints multiplicities and optionally pairwise audience overlap.
     * @param lists one normalized list per source
     * @param platform selected platform
     * @param historical true for observations of the same account
     */
    private static void printFrequency(List<List<String>> lists, Platform platform, boolean historical) {
        List<Map.Entry<String, Integer>> ranked = historical ? persistence(lists, platform)
                : rankFrequency(frequencyMultiset(lists, platform));
        System.out.println(historical ? "Observed follower persistence:" : "Shared connection frequency:");
        for (Map.Entry<String, Integer> entry : ranked) {
            System.out.printf(Locale.ROOT, "@%s: %d/%d (%.2f%%)%n", entry.getKey(), entry.getValue(),
                    lists.size(), 100.0 * entry.getValue() / lists.size());
        }
        if (historical) return;
        List<Set<String>> sets = new ArrayList<>();
        for (List<String> list : lists) sets.add(usernameSet(list, platform));
        for (int i = 0; i < sets.size(); i++) {
            for (int j = i + 1; j < sets.size(); j++) {
                Set<String> a = sets.get(i), b = sets.get(j);
                int shared = sharedCount(a, b);
                long unique = (long) a.size() + b.size() - shared;
                double similarity = unique == 0 ? Double.NaN : (double) shared / unique;
                String percent = Double.isNaN(similarity) ? "N/A" : String.format(Locale.ROOT, "%.2f%%", similarity * 100);
                System.out.printf("Lists %d/%d Jaccard similarity: %s (%d shared, %d unique)%n",
                        i + 1, j + 1, percent, shared, unique);
            }
        }
    }

    /** Runs the reproducible synthetic demonstration from the research plan. */
    private static void demo() {
        List<String> a = Arrays.asList("Alex", "Sarah", "John", "@ALEX");
        List<String> b = Arrays.asList("alex", "Sarah", "Emma");
        List<String> c = Arrays.asList("Alex", "Michael", "John");
        System.out.println("FollowDrop - Sets and Multisets (synthetic data)");
        System.out.println("\n--- Relationship insights ---");
        printRelationships(a, b, Platform.INSTAGRAM);
        System.out.println("\n--- Follower changes ---");
        printChanges(a, b, Platform.INSTAGRAM);
        System.out.println("\n--- Shared following lists (three different users) ---");
        printFrequency(Arrays.asList(a, b, c), Platform.INSTAGRAM, false);
        System.out.println("\n--- Historical follower lists (three observations of one account) ---");
        printFrequency(Arrays.asList(a, b, c), Platform.INSTAGRAM, true);
    }

    /**
     * Entry point. Without arguments, runs a synthetic demonstration. File mode
     * accepts two or more UTF-8 text files, never logs in to social media.
     * @param args optional --x, mode, then input file paths
     */
    public static void main(String[] args) {
        if (args.length == 0) { demo(); return; }
        if (args.length == 1 && (args[0].equals("--help") || args[0].equals("-h"))) {
            printUsage(); return;
        }
        int offset = args[0].equals("--x") ? 1 : 0;
        Platform platform = offset == 1 ? Platform.X : Platform.INSTAGRAM;
        try {
            if (args.length - offset < 3) throw new IllegalArgumentException("Provide a mode and at least two lists.");
            String mode = args[offset];
            if (!Arrays.asList("relationships", "changes", "shared", "persistence").contains(mode)) {
                throw new IllegalArgumentException("Unknown mode: " + mode);
            }
            if ((mode.equals("relationships") || mode.equals("changes")) && args.length - offset != 3) {
                throw new IllegalArgumentException("This mode requires exactly two files.");
            }
            List<List<String>> lists = new ArrayList<>();
            Set<java.nio.file.Path> paths = new HashSet<>();
            for (int i = offset + 1; i < args.length; i++) {
                if (!paths.add(Paths.get(args[i]).toRealPath())) throw new IllegalArgumentException("Use a different file for each source or snapshot.");
                lists.add(readList(args[i], platform));
            }
            switch (mode) {
                case "relationships": printRelationships(lists.get(0), lists.get(1), platform); break;
                case "changes": printChanges(lists.get(0), lists.get(1), platform); break;
                case "shared": printFrequency(lists, platform, false); break;
                case "persistence": printFrequency(lists, platform, true); break;
                default: throw new IllegalArgumentException("Unknown mode: " + mode);
            }
        } catch (IOException | IllegalArgumentException e) {
            System.err.println("FollowDrop: " + e.getMessage());
            printUsage();
            System.exit(1);
        }
    }

    /** Displays command-line usage and the input requirements. */
    private static void printUsage() {
        System.out.println("Usage: java FollowDropAnalysis [--x] relationships|changes|shared|persistence list1.txt list2.txt [list3.txt ...]");
        System.out.println("Use one platform, one direction per shared analysis, and snapshots of one account for persistence.");
        System.out.println("Files: usernames separated by newlines, commas or whitespace. Empty files mean observed empty lists.");
    }
}
