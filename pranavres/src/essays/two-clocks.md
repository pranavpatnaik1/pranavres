An LLM can start answering almost immediately, then pause halfway through a sentence. The pause is especially strange when the answer was moving along just fine. Nothing about your question changed. Someone else's request may have arrived at the server.

Say your answer is streaming when another person submits a long document for summarization. The server can read their document immediately, pausing your answer while it does. Or it can keep your answer moving and make them wait. A busy server makes versions of this choice every few milliseconds. Understanding that choice explains why a model can look fast in a benchmark and still feel slow to use.

## The two jobs

Reading a prompt is called prefill. The model processes its input tokens and builds the keys and values it will need while answering. It can work on many prompt positions in parallel. A long document gives the GPU a large batch of work to do at once.

Writing the answer is called decode. The model produces one token, adds it to the context, and runs again to produce the next. It cannot write token two until it has chosen token one. Put enough requests together and the GPU can work on their next tokens in a batch. Each individual answer still advances one step at a time.

There are two useful measurements here. Time to first token is how long a new request waits before the answer begins. Time per output token describes the pace once it starts. A server can produce plenty of tokens per second in total while one person waits a long time to begin and another watches an answer stall. The [DistServe paper](https://arxiv.org/abs/2401.09670) treats these delays as separate targets.

Suppose an answer is arriving at one token every 40 milliseconds. A newly arrived document takes 400 milliseconds to read in one uninterrupted pass. If the GPU reads it before returning to the ongoing answer, that answer misses roughly ten of its usual token intervals. The numbers are illustrative. What matters is that the document and the answer are waiting for the same device, and total throughput does not tell us who waited.

## Why batching alone does not settle it

Batching makes a GPU more efficient by putting several requests into one model execution. In a fixed batch, however, every request would have to arrive together, and a short answer could leave an empty slot while longer answers continue. Continuous batching revisits the set of active requests after each step. New work joins as capacity becomes available, and finished work leaves. The [vLLM engine walkthrough](https://vllm-project.github.io/2025/09/05/anatomy-of-vllm.html) shows this scheduler loop and the cache blocks that support it.

Continuous batching fills gaps as requests finish. It does not make a long prefill step short. A document can still occupy the GPU long enough for an answer in progress to stop visibly.

Chunked prefill does that by splitting the prompt into pieces. The GPU reads part of the document, generates tokens for ongoing answers, then returns to the document. Those answers stream more steadily. The new request can wait longer for its first token than it would if the GPU read the entire document at once. Smaller chunks create more chances to switch jobs, though each switch has a cost.

Chunk size sets a real tradeoff. Larger pieces finish a new prompt sooner, but can interrupt an answer for longer. Smaller pieces protect the answer's pace while making the document wait through more decode steps. A service that handles quick chats alongside long summaries has to choose how much interruption is acceptable; there is no chunk size that removes both delays.

## Separating the work

Another approach is to put prefill and decode on different GPUs. A prefill GPU reads prompts and builds their KV caches. A decode GPU receives the resulting state and produces answers. The phases no longer interrupt each other on the same device. They can also use different batching and parallelism choices, because a large prompt and a stream of single token steps do not need identical configurations.

The decode GPU still needs the KV cache built during prefill, so that state has to travel between the two GPUs. Long prompts produce more data to transfer. A slow connection can erase the benefit of separating the work. [DistServe](https://arxiv.org/abs/2401.09670) accounts for the connection between GPUs when placing the two phases. Its reported gains depend on the models, traffic, and latency targets it tested.

Separation moves the scheduling problem up a level. A burst of new requests can fill the prefill GPUs. Once those prompts are read, the decode GPUs have to absorb all of their answers. Assigning more GPUs to either phase helps only while that phase is the bottleneck. The right split changes with the lengths of incoming prompts and answers, as well as how many people arrive at once.

## Measuring the result

To tell whether a scheduling change helped, replay a representative mix of requests. Record prompt length, output length, arrival time, first token time, and the gaps between later tokens for each request. Averages can hide the pauses that prompted this investigation. Look at the slow end of the distribution and at what was running when those delays occurred.

Compare policies under the same request stream. Try large uninterrupted prefills, chunked prefills, or separate hardware, while keeping the model and sampling settings fixed. Measure how many requests meet both first token and output pace targets. Raw tokens per second can rise even as more people experience a stall. Counting requests served within the targets catches that difference.

## What the pause tells us

Return to the answer that stopped halfway through a sentence. The model did not suddenly need more time to choose its next word. The GPU was occupied with other work. Chunking that work can shorten the pause. Moving it to another GPU can prevent the direct interruption, provided the cache transfer and capacity split are handled well. Neither choice is visible in the model's weights, and neither can be judged by tokens per second alone.

The question for a serving system is therefore specific: under the traffic people actually send, how often does a new request wait too long, and how often does an answer already underway stop moving? Those two experiences should be measured together. Otherwise a change that makes the server look faster can simply move the wait from one person to another.
