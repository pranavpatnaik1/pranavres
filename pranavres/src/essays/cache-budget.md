A model fits on your GPU. Then a few people start long conversations, and suddenly there is no room for the next request. The weights have not changed size. So what filled the memory? The server is keeping a growing record of the tokens each conversation has already used.

That record is the KV cache. Its size helps explain why the same model can serve many short chats but struggle with a handful of long ones.

## The work the cache saves

Say the model has read “The train arrived at” and is about to write the next token. Attention lets that new position look back at the earlier ones. In each attention layer, the earlier tokens have produced keys and values. The new position uses its query to compare against those keys, then combines the corresponding values. Saving the old keys and values means the model can use them again for the following token without recalculating the whole prefix.

The cache uses memory to avoid repeated computation. Without it, generating each new token would require the model to recalculate information from the earlier conversation.

The cache is not one object shared by everyone. Each active sequence has its own history, apart from cases where identical prefixes can be shared. A server handling many conversations has to keep many histories available. They differ in length, and their final lengths are unknown when they arrive.

## The memory calculation

A first estimate is straightforward. For each stored token, count the number of layers, the number of KV heads, the width of each head, and the bytes used for each stored number. Multiply by two because there are both keys and values. In compact form:

$$
\text{bytes per token}
= 2 \times L \times H_{\mathrm{KV}} \times d \times b
$$

Here, $L$ is the number of layers, $H_{\mathrm{KV}}$ is the number of KV heads, $d$ is the width of each head, and $b$ is the number of bytes per stored value. The factor of two counts keys and values.

For example, take 32 layers, 8 KV heads, a head width of 128, and two bytes per number:

$$
\begin{aligned}
2(32)(8)(128)(2) &= 131{,}072\ \text{bytes} \\
&= 128\ \text{KiB per token}.
\end{aligned}
$$

At 8,192 tokens, one conversation needs about 1 GiB. Sixteen conversations of that length need about 16 GiB for their caches alone. These are example dimensions, but the calculation is the same for any model.

The estimate leaves out model weights, temporary work space, allocator overhead, and other buffers. It also assumes that every sequence is exactly the stated length. Real traffic is uneven. One user has a hundred token question. Another brings a long document. A third asks for a long answer whose final length cannot be known in advance.

The formula gives you the cost of a token, but it does not tell you how many tokens each person will generate. Reserve room for the longest possible answer and most of it stays empty. Reserve too little, and an answer can run out of space halfway through. The server has to manage caches that grow at different rates and disappear when their requests finish.

## Give each request only what it needs

PagedAttention attacks the allocation problem. It divides a sequence's cache into blocks. The blocks for one request do not have to occupy one continuous region of GPU memory. A table maps the logical order of tokens to the physical blocks that hold their keys and values. When a sequence grows, the cache manager gives it another block. When it ends, its blocks return to the pool.

Think of the blocks as pages in a book. The pages for one conversation don't have to sit together in GPU memory, because the table tells the attention code where to find them. A request can take another block when it needs one and give its blocks back when it finishes. There is still some unused room in the last block, and the table has a cost. But the server no longer has to reserve a huge continuous space for words that haven't been written. The [PagedAttention paper](https://arxiv.org/abs/2309.06180) explains how this changes serving throughput.

Block allocation also makes sharing possible. If two requests begin with the same prompt prefix, their matching cache blocks can be reused instead of recomputed and stored twice. The prefix has to match at the token level and under the same model context. Two prompts that merely mean the same thing do not share cached attention state. Prefix reuse helps repeated system instructions or common document prefixes, but it does little for completely different prompts.

PagedAttention makes room easier to allocate. Each token still creates the same amount of data. Reducing that amount requires a change to the model's attention design.

## Reducing the data per token

The number of KV heads matters directly in the size formula. Multi head attention can give each query head its own key and value head. Grouped query attention lets several query heads share one KV head. Fewer KV heads mean less cache data per token. The model has to be built or adapted for that arrangement; a serving engine cannot simply discard heads from a model and expect the same behavior.

DeepSeek V2 takes a different route with multi head latent attention. It projects the information needed to form keys and values into a smaller shared latent vector, then stores that vector for each token. It also stores a separate positional key. The projections that use the latent state are part of the model. This is a change to the attention architecture, not a memory allocator trick added after training.

The separate positional key matters because rotary position information depends on token position. Folding that position dependent operation into the compressed path would obstruct the efficient form of the calculation. The [DeepSeek V2 paper](https://arxiv.org/abs/2405.04434) explains this separation and reports a large KV cache reduction against its DeepSeek 67B comparison. That reported percentage is specific to the models being compared. It should not be applied to an unrelated model without checking its dimensions.

These techniques affect different parts of serving. Grouped query attention and latent attention reduce the data each token creates. PagedAttention places that data in memory. Continuous batching decides when requests run. A server can improve one of those areas and still be limited by another.

## Why this changes who gets served

Imagine a GPU with enough free cache space for eight long sequences at their current lengths. Admitting a ninth request is not automatically safe. The first eight are still generating, so their caches will grow. A scheduler has to budget for that growth, decide what work to run now, and handle the case where cache blocks are unavailable. The [vLLM engine walkthrough](https://vllm-project.github.io/2025/09/05/anatomy-of-vllm.html) describes how its scheduler asks the cache manager for blocks and how finished requests return them.

The user notices this memory decision as time. If there is room for more active requests, the GPU can batch more work and the queue can move. If memory is stranded or exhausted, some requests wait even when the processor has capacity for more arithmetic. A faster attention kernel does not fix a queue blocked by cache space.

To evaluate a serving change, measure more than peak GPU memory. Track active requests, cache utilization, the fraction of reserved cache that holds useful tokens, queue time, and output pace across short and long contexts. Run the same request trace before and after the change. A memory saving is valuable when it admits useful work without making the people already being served wait unacceptably long.

The size formula is useful, but it only describes one token. On a real server, those tokens belong to conversations that arrive at different times and keep growing. How much the model stores, where the server puts it, and who gets to generate the next token all shape the experience of the person waiting for an answer.
