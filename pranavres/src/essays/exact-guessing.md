Here's the question behind speculative decoding: how can a smaller model guess the next few words for a larger one without changing what the larger model would say? The large model normally writes one token at a time. Each token depends on everything before it. Let a second model jump ahead and it seems like you've changed the answer.

Yet the method can preserve the large model's output probabilities. The trick isn't just checking whether the guesses look reasonable. It's deciding exactly how often to accept each one, and what to do when one fails.

## Let the small model go first

Call the small model the draft and the large model the target. Starting from the same prompt, the draft proposes several tokens in sequence. It is cheap enough to run those small steps quickly. The target then processes the proposed sequence in one pass and produces probabilities for each proposed position. It can evaluate those positions together because the draft has already supplied the earlier tokens for the pass.

Suppose the draft proposes four tokens. If the first three pass the acceptance test and the fourth fails, the algorithm keeps the first three, samples a correction at position four, and throws away the rest of that draft. The next round starts from the corrected prefix. If all four pass, the target's pass also provides a distribution for one further token.

Notice that we've added a whole second model. Why would this be faster? The small model's steps are cheap, and one pass through the large model checks several positions at once. We save time spent waiting on separate large model passes. We don't necessarily do less arithmetic overall. That's the distinction behind the [original speculative decoding paper](https://arxiv.org/abs/2211.17192).

## “Looks right” isn't enough

Imagine the next token can only be A or B. The target assigns 70 percent to A and 30 percent to B. The draft assigns 90 percent to A and 10 percent to B. If we always accept the draft's choice, the output follows the draft: A appears 90 percent of the time. If we accept only when the target also picks the same token, the result depends on the details of that comparison and still does not generally reproduce the target's distribution.

Here's the actual rule. Call the target's probability for a token p(x), and the draft's probability q(x). Accept a proposed token with probability equal to the smaller of 1 and p(x) divided by q(x). If the draft gives a token zero probability, it never proposes that token, so we don't need to divide by zero.

In the A and B example, a proposed A is accepted with probability 7 divided by 9. A proposed B is always accepted because the target gives B more probability than the draft does. Since the draft proposes A 90 percent of the time, accepted A accounts for 70 percent of all attempts. Accepted B accounts for 10 percent. There is still a 20 percent rejection rate, and all of that missing probability must go to B.

So what happens to the rejected 20 percent? We can't just draw a fresh token from the target. That would give A extra chances and push it above 70 percent. Instead, we sample from what the target still needs after the accepted guesses. For each token, take the larger of zero and p(x) minus q(x), then normalize. In this example A needs nothing more and B needs the full 20 percent. Every rejection becomes B. Count the accepted guesses and corrections together: A gets 70 percent, B gets 30 percent.

The [paper's correctness proof](https://arxiv.org/html/2211.17192v2) states the general version. Accepted samples contribute the overlap between p and q. Corrections contribute the rest of p. Add those two parts and the draft distribution disappears from the final answer. The rule is applied at each position conditional on the tokens already accepted, so the argument extends from one token to a whole generated sequence.

## Does it print the exact same sentence?

Not necessarily. When the model samples, “exact” means each possible answer has the same chance it would have had with the large model alone. Two runs can still print different sentences, even with the same seed, because the algorithm makes random choices in a different order.

The target probabilities used in the acceptance rule must be the probabilities of the decoder we want to preserve. If temperature or another sampling transformation defines the target distribution, the check has to use that distribution. Changing the target's sampling rule while claiming exactness to the old one would make the claim meaningless.

Greedy decoding is a different case. There the target always chooses its highest scoring token. A draft token is kept only while it matches the target's choice at each position. At the first mismatch, the target's token replaces it. The resulting deterministic output follows the target, subject to the usual numerical behavior of the implementation.

Exactness also does not imply identical floating point execution. Kernels, batching, and hardware can introduce small numerical differences in model scores. The algorithm's mathematical guarantee assumes that the target probabilities used for checking are the probabilities of the target computation being preserved.

## When is the guessing actually faster?

The small model has to be genuinely cheap, and the large model has to accept enough of its guesses. If most drafts fail at the first token, we've done extra work to move forward one step. If the draft model is too large, it can predict well but take so long that we lose the speed advantage anyway.

The acceptance rate has a precise relationship to the two distributions. For one position, averaged over draft samples, it equals the sum of the smaller of p(x) and q(x) across possible tokens. When the distributions are close, the overlap is high. When they disagree, rejections become common. That is why a draft trained for the same language and task can work better than a much smaller model that rarely predicts what the target would favor.

The best number of proposed tokens is also workload dependent. Proposing too few leaves potential parallel work unused. Proposing too many wastes draft steps after the likely first rejection. The target still has to score the draft, and the server has to maintain state for both models. At high batch sizes, the target GPU may already be well utilized, so the benefit seen for one request does not automatically translate into higher server throughput.

A fair measurement keeps the target model, prompts, output settings, and hardware fixed. Compare time to first token, time per output token, total accepted tokens per target pass, and the cost of the draft. Test short and long outputs separately. Report the acceptance pattern, not just a headline speedup. The [speculative decoding paper](https://arxiv.org/abs/2211.17192) reports gains for its models and settings, while its analysis makes clear why draft cost and acceptance control those gains.

The neat part is the correction after a bad guess. The small model gets to propose a route through the sentence. The large model decides how much of it survives, and the rejected probability gets put back exactly where it belongs. That's how you can guess ahead and still let the large model define the answer.
