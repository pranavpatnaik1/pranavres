Sometimes you wait for an LLM to start answering. Other times it starts right away, then stalls in the middle of a sentence. Those delays feel similar from your side of the screen, but they happen during different jobs. The server first reads your prompt. Then it generates the answer one token at a time. Both jobs need the GPU, and a busy server has to decide which one runs next.

Say one answer is already streaming when a second person submits a long document for summarization. The server can read the document immediately, but the first answer will pause while it does. It can also keep generating the first answer and make the new request wait. That choice is made repeatedly as requests arrive and finish.

## The two jobs

Reading a prompt is called prefill. The model processes its input tokens and builds the keys and values it will need while answering. It can work on many prompt positions in parallel. A long document gives the GPU a large batch of work to do at once.

Writing the answer is called decode. The model produces one token, adds it to the context, and runs again to produce the next. It cannot write token two until it has chosen token one. Put enough requests together and the GPU can work on their next tokens in a batch. Each individual answer still advances one step at a time.

This gives us two clocks. Time to first token measures the wait before an answer begins. Time per output token measures its pace once it has started. A server can generate plenty of tokens per second overall while doing badly on either clock. The [DistServe paper](https://arxiv.org/abs/2401.09670) treats them as separate targets for that reason.

Suppose an answer is arriving at one token every 40 milliseconds. A new document takes 400 milliseconds to read in one uninterrupted pass. If the GPU reads it before returning to the ongoing answer, the next token arrives about ten times later than usual. The document request starts sooner, but the person watching the answer sees it freeze. These numbers are illustrative, but the conflict is real: the scheduler decides how much delay each request absorbs.

## Why batching alone does not settle it

Batching makes a GPU more efficient by putting several requests into one model execution. In a fixed batch, however, every request would have to arrive together, and a short answer could leave an empty slot while longer answers continue. Continuous batching revisits the set of active requests after each step. New work joins as capacity becomes available, and finished work leaves. The [vLLM engine walkthrough](https://vllm-project.github.io/2025/09/05/anatomy-of-vllm.html) shows this scheduler loop and the cache blocks that support it.

That keeps the GPU busy, but a long prompt can still take over one step while other answers wait. The server needs a way to read some of that prompt, advance the ongoing answers, then return to the prompt.

Chunked prefill does that by splitting the prompt into pieces. The GPU reads part of the document, generates tokens for ongoing answers, then returns to the document. Those answers stream more steadily. The new request can wait longer for its first token than it would if the GPU read the entire document at once. Smaller chunks create more chances to switch jobs, though each switch has a cost.

The choice depends on which delay matters most for the service. Giving new prompts more GPU time reduces the wait for their first token. Giving ongoing answers more time makes their streams steadier. The balance will differ between short chats and long document summaries.

## Separating the work

Another approach is to put prefill and decode on different GPUs. A prefill GPU reads prompts and builds their KV caches. A decode GPU receives the resulting state and produces answers. The phases no longer interrupt each other on the same device. They can also use different batching and parallelism choices, because a large prompt and a stream of single token steps do not need identical configurations.

The decode GPU still needs the KV cache built during prefill, so that state has to travel between the two GPUs. Long prompts produce more data to transfer. A slow connection can erase the benefit of separating the work. [DistServe](https://arxiv.org/abs/2401.09670) accounts for the connection between GPUs when placing the two phases. Its reported gains depend on the models, traffic, and latency targets it tested.

There is another cost that is easy to miss. A request may arrive in a burst with many others. Dedicating too much capacity to prefill can leave decode GPUs crowded when those requests begin writing. Dedicating too much to decode can leave new prompts queued. The best allocation changes with the mix of prompt lengths, answer lengths, and arrival rates. A system with predictable traffic has an easier planning problem than one where a long document suddenly lands among hundreds of short chats.

## Measuring the result

Start with a trace of real requests. For each one, record its prompt length, output length, arrival time, first token time, and the intervals between later tokens. Record GPU memory use and the number of active requests alongside those times. A mean latency is not enough. Look at the slow end of the distribution, where long prompts and crowded periods show up.

Then compare policies under the same trace. One policy can give prefill large uninterrupted steps. Another can split prefill into chunks. A third can move it to separate hardware. Keep the model, sampling settings, and request stream fixed. Measure both clocks and total work completed within the latency targets. That last number is often more useful than raw tokens per second: it counts the requests that were actually served at an acceptable pace.

The schedule changes what people experience even when the model stays the same. Measuring the first token and the pace of those after it shows whether an improvement for new requests comes at the expense of answers already in progress.
