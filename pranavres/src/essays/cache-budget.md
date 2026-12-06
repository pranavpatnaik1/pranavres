Say your model fits on a GPU. Great. How many people can use it at once? The answer isn't just about the size of the model. Every prompt and every new token adds to a second pile of data that the GPU has to keep around. A few long conversations can fill the space you thought was free.

That pile is the KV cache. Understanding what it stores makes the memory limits of an inference server much easier to explain.

## Why save anything?

At an attention layer, a token produces a query, a key, and a value. The query for the current position is compared with keys from earlier positions. The resulting weights combine their values. Once an earlier token has produced its key and value, the model can save them for later steps. It does not have to run the entire earlier sequence through the model again every time it generates one more token.

The trade is simple: spend memory now to avoid doing the same computation again. That matters when generating an answer. Every new token would otherwise force the model to redo work for the whole conversation up to that point.

The cache is not one object shared by everyone. Each active sequence has its own history, apart from cases where identical prefixes can be shared. A server handling many conversations has to keep many histories available. They differ in length, and their final lengths are unknown when they arrive.

## How quickly does it grow?

A first estimate is straightforward. For each stored token, count the number of layers, the number of KV heads, the width of each head, and the bytes used for each stored number. Multiply by two because there are both keys and values. In compact form:

    bytes per token = 2 × layers × KV heads × head width × bytes per number

Let's use a model with 32 layers, 8 KV heads, a head width of 128, and two bytes per number. One token takes 131,072 bytes, or 128 KiB. At 8,192 tokens, one conversation needs about 1 GiB. Sixteen conversations of that length need about 16 GiB for their caches alone. These are example dimensions, but the multiplication is the same for any model.

The estimate leaves out model weights, temporary work space, allocator overhead, and other buffers. It also assumes that every sequence is exactly the stated length. Real traffic is uneven. One user has a hundred token question. Another brings a long document. A third asks for a long answer whose final length cannot be known in advance.

Now comes the awkward part. The server doesn't know how long each answer will be. Reserve room for the longest possible answer and most of it stays empty. Reserve too little, and an answer can run out of space halfway through. The cache needs to grow and shrink along with the conversation.

## Give each request only what it needs

PagedAttention attacks the allocation problem. It divides a sequence's cache into blocks. The blocks for one request do not have to occupy one continuous region of GPU memory. A table maps the logical order of tokens to the physical blocks that hold their keys and values. When a sequence grows, the cache manager gives it another block. When it ends, its blocks return to the pool.

Think of the blocks as pages in a book. The pages for one conversation don't have to sit together in GPU memory, because the table tells the attention code where to find them. A request can take another block when it needs one and give its blocks back when it finishes. There is still some unused room in the last block, and the table has a cost. But the server no longer has to reserve a huge continuous space for words that haven't been written. The [PagedAttention paper](https://arxiv.org/abs/2309.06180) explains how this changes serving throughput.

Block allocation also makes sharing possible. If two requests begin with the same prompt prefix, their matching cache blocks can be reused instead of recomputed and stored twice. The prefix has to match at the token level and under the same model context. Two prompts that merely mean the same thing do not share cached attention state. Prefix reuse helps repeated system instructions or common document prefixes, but it does little for completely different prompts.

There is an important distinction here. Paging helps the server use its cache space. It doesn't make each token's keys and values smaller. To do that, you have to change what the model stores.

## Can the model store less?

The number of KV heads matters directly in the size formula. Multi head attention can give each query head its own key and value head. Grouped query attention lets several query heads share one KV head. Fewer KV heads mean less cache data per token. The model has to be built or adapted for that arrangement; a serving engine cannot simply discard heads from a model and expect the same behavior.

DeepSeek V2 takes a different route with multi head latent attention. It projects the information needed to form keys and values into a smaller shared latent vector, then stores that vector for each token. It also stores a separate positional key. The projections that use the latent state are part of the model. This is a change to the attention architecture, not a memory allocator trick added after training.

Why keep a positional piece outside the main latent? Rotary position information depends on token position. Folding that position dependent operation into the compressed path would obstruct the efficient form of the calculation. The [DeepSeek V2 paper](https://arxiv.org/abs/2405.04434) explains this separation and reports a large KV cache reduction against its DeepSeek 67B comparison. That reported percentage is specific to the models being compared. It should not be applied to an unrelated model without checking its dimensions.

It's easy to lump all of these under “faster inference,” but they solve different problems. Grouped query attention and latent attention reduce the data each token creates. PagedAttention finds room for that data. Continuous batching decides when requests run. Saving memory doesn't automatically fix scheduling, and a good scheduler can't invent memory that isn't there.

## Why this changes who gets served

Imagine a GPU with enough free cache space for eight long sequences at their current lengths. Admitting a ninth request is not automatically safe. The first eight are still generating, so their caches will grow. A scheduler has to budget for that growth, decide what work to run now, and handle the case where cache blocks are unavailable. The [vLLM engine walkthrough](https://vllm-project.github.io/2025/09/05/anatomy-of-vllm.html) describes how its scheduler asks the cache manager for blocks and how finished requests return them.

The user notices this memory decision as time. If there is room for more active requests, the GPU can batch more work and the queue can move. If memory is stranded or exhausted, some requests wait even when the processor has capacity for more arithmetic. A faster attention kernel does not fix a queue blocked by cache space.

To evaluate a serving change, measure more than peak GPU memory. Track active requests, cache utilization, the fraction of reserved cache that holds useful tokens, queue time, and output pace across short and long contexts. Run the same request trace before and after the change. A memory saving is valuable when it admits useful work without making the people already being served wait unacceptably long.

The size formula is useful, but it only describes one token. On a real server, those tokens belong to conversations that arrive at different times and keep growing. How much the model stores, where the server puts it, and who gets to generate the next token all shape the experience of the person waiting for an answer.
