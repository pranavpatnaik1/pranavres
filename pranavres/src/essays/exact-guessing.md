Suppose a small model drafts “The train left late.” A larger model accepts “The train” but rejects “left.” The final word in the draft is no longer useful, because it follows a word the larger model did not choose. Still, checking those guesses in one pass can be faster than asking the large model to produce every token in a separate pass.

The difficult part is preserving the larger model's answer. Replacing a rejected guess with a fresh sample seems reasonable, but it changes the probabilities of what comes next. Speculative decoding needs a correction that accounts for the draft tokens already accepted.

## Let the small model go first

Call the small model the draft and the large model the target. The draft proposes several tokens in sequence. The target reads those proposed tokens in one pass and gives probabilities for each position. It can check the positions together because the draft has already supplied the earlier tokens. That is where the time saving comes from.

In the example above, the target keeps the first two draft tokens, samples a correction at the third position, and discards the fourth. The next round starts from the corrected text. If every proposed token passes, the target's pass also provides a distribution for one further token.

The draft adds work, but its steps are cheap. One pass through the large model checks several positions at once, saving time otherwise spent on separate large model passes. The total arithmetic does not necessarily fall. The [original speculative decoding paper](https://arxiv.org/abs/2211.17192) analyzes that difference.

## Why checking the words is not enough

Imagine the next token can only be A or B. The target gives A a 70 percent chance and B a 30 percent chance. The draft gives A a 90 percent chance and B a 10 percent chance. Accept every draft token and A now appears 90 percent of the time. We have changed the model's answer. Checking whether the target also picks the same token does not generally fix the probabilities either.

The acceptance rule uses both models' probabilities. Let $p(x)$ be the target's probability for token $x$, and $q(x)$ the draft's probability for the same token. Accept a proposed token with probability

$$
P(\text{accept }x) = \min\!\left(1, \frac{p(x)}{q(x)}\right).
$$

If the draft gives a token zero probability, it never proposes that token, so the ratio is never needed.

In the A and B example, a proposed A is accepted with probability $0.7/0.9 = 7/9$. A proposed B is always accepted because the target gives B more probability than the draft does. The draft proposes A 90 percent of the time, so accepted A accounts for 70 percent of all attempts. Accepted B accounts for 10 percent. The remaining 20 percent are rejections.

The rejected 20 percent needs a correction. A fresh draw from the target would give A extra chances and push it above 70 percent. Instead, the correction uses only the probability the accepted guesses have not already supplied. Write that leftover amount as $w(x)$, then normalize it into a distribution $r(x)$:

$$
\begin{aligned}
w(x) &= \max(0,\,p(x)-q(x)), \\
r(x) &= \frac{w(x)}{\sum_y w(y)}.
\end{aligned}
$$

In this example A needs nothing more and B needs the full 20 percent. Every rejection becomes B. Count the accepted guesses and corrections together: A gets 70 percent, B gets 30 percent.

The [paper's correctness proof](https://arxiv.org/html/2211.17192v2) states the general version. Accepted samples contribute $\min(p(x),q(x))$. Corrections contribute the rest of $p(x)$. Add those two parts and the draft distribution disappears from the final answer. The rule is applied at each position conditional on the tokens already accepted, so the argument extends from one token to a whole generated sequence.

## What “exact” means here

“Exact” refers to the distribution of possible answers. Each answer has the same chance it would have had with the large model alone. It does not promise that two separate runs print the same sentence. The speculative algorithm makes random choices in a different order from ordinary sampling.

The target probabilities used in the acceptance rule must be the probabilities of the decoder we want to preserve. If temperature or another sampling transformation defines the target distribution, the check has to use that distribution. Changing the target's sampling rule while claiming exactness to the old one would make the claim meaningless.

Greedy decoding is a different case. There the target always chooses its highest scoring token. A draft token is kept only while it matches the target's choice at each position. At the first mismatch, the target's token replaces it. The resulting deterministic output follows the target, subject to the usual numerical behavior of the implementation.

Exactness also does not imply identical floating point execution. Kernels, batching, and hardware can introduce small numerical differences in model scores. The algorithm's mathematical guarantee assumes that the target probabilities used for checking are the probabilities of the target computation being preserved.

## When the extra model pays off

The small model has to be genuinely cheap, and the large model has to accept enough of its guesses. If most drafts fail at the first token, we've done extra work to move forward one step. If the draft model is too large, it can predict well but take so long that we lose the speed advantage anyway.

The acceptance rate has a precise relationship to the two distributions. For one position, averaged over draft samples, it is $\sum_x \min(p(x),q(x))$. When the distributions are close, the overlap is high. When they disagree, rejections become common. That is why a draft trained for the same language and task can work better than a much smaller model that rarely predicts what the target would favor.

The best number of proposed tokens is also workload dependent. Proposing too few leaves potential parallel work unused. Proposing too many wastes draft steps after the likely first rejection. The target still has to score the draft, and the server has to maintain state for both models. At high batch sizes, the target GPU may already be well utilized, so the benefit seen for one request does not automatically translate into higher server throughput.

A fair measurement keeps the target model, prompts, output settings, and hardware fixed. Compare time to first token, time per output token, total accepted tokens per target pass, and the cost of the draft. Test short and long outputs separately. Report the acceptance pattern, not just a headline speedup. The [speculative decoding paper](https://arxiv.org/abs/2211.17192) reports gains for its models and settings, while its analysis makes clear why draft cost and acceptance control those gains.

After a rejection, the correction supplies the probability that the accepted guesses did not. The small model has helped the large one move through several tokens, but the large model still determines how likely each possible answer is.
