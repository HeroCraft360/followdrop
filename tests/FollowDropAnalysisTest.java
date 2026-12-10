import java.util.*;

/** Reproducible regression tests for the independent Java analysis engine. */
public class FollowDropAnalysisTest {
    private static int checks = 0;
    private static void check(boolean result, String label) {
        if (!result) throw new AssertionError(label);
        checks++;
    }
    private static Set<String> set(String... values) { return new HashSet<>(Arrays.asList(values)); }
    public static void main(String[] args) {
        FollowDropAnalysis.Platform ig = FollowDropAnalysis.Platform.INSTAGRAM;
        FollowDropAnalysis.Platform x = FollowDropAnalysis.Platform.X;
        List<String> a = Arrays.asList("Alex", "Sarah", "John", "@ALEX");
        List<String> b = Arrays.asList("alex", "Sarah", "Emma");
        List<String> c = Arrays.asList("Alex", "Michael", "John");
        check(FollowDropAnalysis.usernameSet(a, ig).equals(set("alex", "sarah", "john")), "deduplication");
        check(FollowDropAnalysis.normalizeUsername(" @AlEx ", ig).equals("alex"), "normalize");
        check(FollowDropAnalysis.normalizeUsername("a.b", ig).equals("a.b"), "Instagram period");
        check(FollowDropAnalysis.normalizeUsername("a.b", x) == null, "X invalid period");
        check(FollowDropAnalysis.normalizeUsername("a@b", ig) == null, "invalid embedded @");
        check(FollowDropAnalysis.normalizeUsername(null, ig) == null, "null");
        check(FollowDropAnalysis.usernameSet(Arrays.asList("A_B","a_b","a.b","abcdefghijklmnop","@C"), x).equals(set("a_b","c")), "X rules");
        Map<String,Set<String>> r = FollowDropAnalysis.relationshipInsights(a,b,ig);
        check(r.get("mutuals").equals(set("alex","sarah")), "mutuals");
        check(r.get("notFollowingYouBack").equals(set("emma")), "not following back");
        check(r.get("youDoNotFollowBack").equals(set("john")), "you do not follow back");
        r = FollowDropAnalysis.relationshipInsights(Collections.emptyList(),b,ig);
        check(r.get("notFollowingYouBack").equals(set("alex","sarah","emma")) && r.get("mutuals").isEmpty(), "empty followers");
        Map<String,Set<String>> delta = FollowDropAnalysis.compareFollowers(a,b,ig);
        check(delta.get("unfollowed").equals(set("john")), "missing followers");
        check(delta.get("newFollowers").equals(set("emma")), "new followers");
        check(FollowDropAnalysis.compareFollowers(Arrays.asList("ALEX","@Alex"), Arrays.asList("alex"),ig).get("unfollowed").isEmpty(), "case-only changes");
        check(FollowDropAnalysis.compareFollowers(a,Collections.emptyList(),ig).get("unfollowed").size()==3, "empty later list");
        List<List<String>> lists = Arrays.asList(a,b,c);
        Map<String,Integer> counts = FollowDropAnalysis.frequencyMultiset(lists,ig);
        Map<String,Integer> expected = new HashMap<>();
        expected.put("alex",3); expected.put("john",2); expected.put("sarah",2); expected.put("emma",1); expected.put("michael",1);
        check(counts.equals(expected), "multiset frequency");
        check(FollowDropAnalysis.frequencyMultiset(Arrays.asList(Arrays.asList("A","a"),Arrays.asList("a")),ig).get("a")==2,"duplicates not inflated");
        check(FollowDropAnalysis.frequencyMultiset(Collections.emptyList(),ig).isEmpty(),"empty multiset");
        List<Map.Entry<String,Integer>> ranked = FollowDropAnalysis.persistence(lists,ig);
        List<String> names = new ArrayList<>();
        for (Map.Entry<String,Integer> entry:ranked) names.add(entry.getKey());
        check(names.equals(Arrays.asList("alex","john","sarah","emma","michael")), "frequency ranking");
        check(FollowDropAnalysis.persistence(Arrays.asList(Arrays.asList("A","a"),Collections.emptyList(),Arrays.asList("a")),ig).get(0).getValue()==2,"persistence with empty observation");
        check(FollowDropAnalysis.jaccard(FollowDropAnalysis.usernameSet(a,ig),FollowDropAnalysis.usernameSet(b,ig))==0.5,"Jaccard A/B");
        check(FollowDropAnalysis.jaccard(set("a"),set("a"))==1.0,"identical");
        check(FollowDropAnalysis.jaccard(set("a"),set("b"))==0.0,"disjoint");
        check(FollowDropAnalysis.jaccard(set(),set("a"))==0.0,"one empty");
        check(Double.isNaN(FollowDropAnalysis.jaccard(set(),set())),"both empty");
        check(a.equals(Arrays.asList("Alex","Sarah","John","@ALEX")),"nonmutating");
        int n=50_000; List<String> first=new ArrayList<>(), second=new ArrayList<>();
        for(int i=0;i<n;i++){first.add("user"+i);second.add("user"+(i+n/2));}
        Map<String,Set<String>> large=FollowDropAnalysis.compareFollowers(first,second,ig);
        check(large.get("unfollowed").size()==n/2 && large.get("newFollowers").size()==n/2,"large differences");
        check(FollowDropAnalysis.jaccard(FollowDropAnalysis.usernameSet(first,ig),FollowDropAnalysis.usernameSet(second,ig))==1.0/3,"large Jaccard");
        check(FollowDropAnalysis.frequencyMultiset(Arrays.asList(first,second),ig).size()==75_000,"large multiset");
        System.out.println("PASS: " + checks + " Java checks.");
    }
}
