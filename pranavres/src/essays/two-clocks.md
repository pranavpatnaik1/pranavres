Sometimes you wait for an LLM to start answering. Other times it starts right away, then stalls in the middle of a sentence. Those delays feel similar from your side of the screen, but they happen during different jobs. The server first reads your prompt. Then it generates the answer one token at a time. Both jobs need the GPU, and a busy server has to decide which one runs next.

Imagine Ada asks a short question and Ben uploads a long document for a summary. Ada's answer is already coming in when Ben's prompt arrives. If the GPU reads Ben's document in one go, Ada's answer pauses. If it keeps writing Ada's answer, Ben waits longer for his first word. The server has to decide how to divide its time between them.

## The two jobs

Reading a prompt is called prefill. The model processes its input tokens and builds the keys and values it will need while answering. It can work on many prompt positions in parallel. Ben's document gives the GPU a large batch of work to do at once.

Writing the answer is called decode. The model produces one token, adds it to the context, and runs again to produce the next. It cannot write token two until it has chosen token one. Put enough requests together and the GPU can work on their next tokens in a batch. Ada's own answer still advances one step at a time.

This gives us two clocks. Time to first token measures Ben's wait for an answer to begin. Time per output token measures the pace of Ada's answer once it has started. A server can generate plenty of tokens per second overall while doing badly on either clock. The [DistServe paper](https://arxiv.org/abs/2401.09670) treats them as separate targets for that reason.

Take an illustrative case. Ada is getting a token every 40 milliseconds. Ben's document takes 400 milliseconds to read in one uninterrupted pass. If the GPU reads all of it before returning to Ada, her next token arrives about ten times later than usual. Ben starts sooner, but Ada's answer pauses. If the server prioritizes Ada, Ben waits longer for his first word. The scheduling choice affects both people in ways that a single throughput number will miss.

## Why batching alone does not settle it

Batching makes a GPU more efficient by putting several requests into one model execution. In a fixed batch, however, every request would have to arrive together, and a short answer could leave an empty slot while longer answers continue. Continuous batching revisits the set of active requests after each step. New work joins as capacity becomes available, and finished work leaves. The [vLLM engine walkthrough](https://vllm-project.github.io/2025/09/05/anatomy-of-vllm.html) shows this scheduler loop and the cache blocks that support it.

That keeps the GPU busy, but it does not settle the conflict between Ada and Ben. Ben's long prompt can still take over one step while Ada waits for her next token. The server needs a way to read some of Ben's prompt, let Ada advance, then return to Ben.

Chunked prefill does that by splitting the prompt into pieces. Read part of Ben's document, write another token for Ada, then go back to Ben. Ada gets a steadier answer. Ben might wait longer for his first token than he would if the GPU read his whole document at once. Smaller chunks give the scheduler more chances to switch jobs, but switching also has a cost.

The choice depends on which delay matters most for the service. Giving new prompts more GPU time reduces the wait for their first token. Giving ongoing answers more time makes their streams steadier. The balance will differ between short chats and long document summaries.

## Separating the work

Another approach is to put prefill and decode on different GPUs. A prefill GPU reads prompts and builds their KV caches. A decode GPU receives the resulting state and produces answers. The phases no longer interrupt each other on the same device. They can also use different batching and parallelism choices, because a large prompt and a stream of single token steps do not need identical configurations.

The decode GPU still needs the KV cache built during prefill, so that state has to travel between the two GPUs. Long prompts produce more data to transfer. A slow connection can erase the benefit of separating the work. [DistServe](https://arxiv.org/abs/2401.09670) accounts for the connection between GPUs when placing the two phases. Its reported gains depend on the models, traffic, and latency targets it tested.

There is another cost that is easy to miss. A request may arrive in a burst with many others. Dedicating too much capacity to prefill can leave decode GPUs crowded when those requests begin writing. Dedicating too much to decode can leave new prompts queued. The best allocation changes with the mix of prompt lengths, answer lengths, and arrival rates. A system with predictable traffic has an easier planning problem than one where a long document suddenly lands among hundreds of short chats.

## Measuring the result

Start with a trace of real requests. For each one, record its prompt length, output length, arrival time, first token time, and the intervals between later tokens. Record GPU memory use and the number of active requests alongside those times. A mean latency is not enough. Look at the slow end of the distribution, where long prompts and crowded periods show up.

Then compare policies under the same trace. One policy can give prefill large uninterrupted steps. Another can split prefill into chunks. A third can move it to separate hardware. Keep the model, sampling settings, and request stream fixed. Measure both clocks and total work completed within the latency targets. That last number is often more useful than raw tokens per second: it counts the requests that were actually served at an acceptable pace.

Ada and Ben use the same model, but the schedule changes what each of them experiences. Measuring the wait for the first token and the pace of the tokens after it shows whether a change helps one request while slowing another.
