An LLM normally generates one token, reads that token, and then generates the next. Each step needs another pass through the model. If a smaller model can write a few plausible tokens first, the large model can examine several positions in one pass. It sounds like a straightforward way to save time until the two models disagree.

Suppose the small model drafts “The train left late.” The large model accepts “The train” but rejects “left.” It must throw away “late,” too, because that word followed a token the large model did not accept. More subtly, the replacement for “left” cannot be a fresh sample from the large model. The accepted drafts have already used some of the probability assigned to possible next tokens. Sampling again without accounting for them would change the large model's output distribution.

## Let the small model go first

Call the small model the draft and the large model the target. The draft proposes several tokens in sequence. The target reads those proposed tokens in one pass and gives probabilities for each position. It can check the positions together because the draft has already supplied the earlier tokens. That is where the time saving comes from.

In the example above, the target keeps the first two draft tokens, samples a correction at the third position, and discards the fourth. The next round starts from the corrected text. If every proposed token passes, the target's pass also provides a distribution for one further token.

The draft adds work, but its steps are cheap relative to the target. One pass through the large model checks several positions at once, avoiding separate large model passes for accepted tokens. The total arithmetic does not necessarily fall. The goal is to reduce elapsed time, and the [original speculative decoding paper](https://arxiv.org/abs/2211.17192) analyzes when that works.

## Why checking the words is not enough

Imagine the next token can only be A or B. The target gives A a 70 percent chance and B a 30 percent chance. The draft gives A a 90 percent chance and B a 10 percent chance. If we accept every draft token, A appears 90 percent of the time. The output now follows the draft's preferences. Asking the target to make a separate pick and keeping a match does not generally restore its probabilities either.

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

This distinction matters when reporting results. An exact sampling algorithm preserves a distribution under its mathematical assumptions; it does not promise byte for byte identical runs. Different kernels, batching, and hardware can also introduce small numerical changes to scores. A speed comparison should state which target decoder was preserved and which implementation was measured.

## When the extra model pays off

The small model has to be genuinely cheap, and the large model has to accept enough of its guesses. If most drafts fail at the first token, we've done extra work to move forward one step. If the draft model is too large, it can predict well but take so long that we lose the speed advantage anyway.

The acceptance rate has a precise relationship to the two distributions. For one position, averaged over draft samples, it is $\sum_x \min(p(x),q(x))$. When the distributions are close, the overlap is high. When they disagree, rejections become common. That is why a draft trained for the same language and task can work better than a much smaller model that rarely predicts what the target would favor.

The best number of proposed tokens is also workload dependent. Proposing too few leaves potential parallel work unused. Proposing too many wastes draft steps after the likely first rejection. The target still has to score the draft, and the server has to maintain state for both models. At high batch sizes, the target GPU may already be well utilized, so the benefit seen for one request does not automatically translate into higher server throughput.

A fair measurement keeps the target model, prompts, output settings, and hardware fixed. Compare time per output token, accepted tokens per target pass, and the time spent drafting and checking. Test short and long outputs separately. Report the acceptance pattern alongside the speedup. The [speculative decoding paper](https://arxiv.org/abs/2211.17192) reports gains for its models and settings; its analysis also shows why draft cost and acceptance determine those gains.

## The limit of the shortcut

The draft can suggest tokens and save passes through the target. It cannot decide the final probabilities. In the A and B example, accepted drafts account for 70 percent A and 10 percent B. The correction sends the remaining 20 percent to B. After both routes are counted, the output follows the target's 70/30 split despite the draft's 90/10 preference. This is the part of speculative decoding that makes it more than a clever batching trick.

The correctness proof tells us the shortcut is safe for the target distribution. It says nothing about whether it is fast on a particular server. If drafts are rejected early, the large model advances only a token or two per check and the draft's work becomes overhead. If several tokens survive each check, the server avoids enough large model passes to make the extra work worthwhile. Both results can be true with the same algorithm. The useful speedup has to be measured for the models, prompts, and load the server actually handles.
