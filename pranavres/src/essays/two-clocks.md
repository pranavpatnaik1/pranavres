A chat model has to read your prompt before it can answer. That sounds obvious. But reading the prompt and writing the answer are very different jobs for a GPU, and they can get in each other's way. It's why a server can look fast on paper while you wait ages for the first word. Or it starts answering right away, then pauses halfway through a sentence.

Imagine two people sharing that server. Ada asks a short question. Ben uploads a long document and asks for a summary. Ada's answer has already started when Ben's prompt arrives. Should the GPU stop to read Ben's document, or keep writing Ada's answer? Someone waits either way.

## The two jobs

Reading a prompt is called prefill. The model processes the input tokens and builds the keys and values it will need later. It can work on many prompt positions in parallel. A long prompt still takes time, but the GPU has a substantial amount of computation to perform in each pass.

Writing the answer is called decode. At each step the model produces the next token, then uses that token as part of the context for the following step. The second step cannot start until the first has finished. For one request, decoding is a serial chain. Batching many requests lets the GPU work on several next tokens at once, but it does not remove the dependency inside any single answer.

There are two useful clocks here. Time to first token tells you how long you wait before the answer begins. Time per output token tells you how quickly the rest arrives. If you only count total tokens per second, you can miss both problems. The [DistServe paper](https://arxiv.org/abs/2401.09670) treats the clocks separately for exactly this reason.

Put some rough numbers on it. Ada is getting a token every 40 milliseconds. Ben's document takes 400 milliseconds to read in one uninterrupted pass. If the GPU reads all of it before returning to Ada, her next token arrives about ten times later than usual. Ben starts sooner, but Ada's answer freezes. Give Ada priority instead, and Ben waits for his first word. These numbers are just an illustration. The point is that the scheduler decides whose delay we notice.

## Why batching alone does not settle it

Batching makes a GPU more efficient by putting several requests into one model execution. In a fixed batch, however, every request would have to arrive together, and a short answer could leave an empty slot while longer answers continue. Continuous batching revisits the set of active requests after each step. New work joins as capacity becomes available, and finished work leaves. The [vLLM engine walkthrough](https://vllm-project.github.io/2025/09/05/anatomy-of-vllm.html) shows this scheduler loop and the cache blocks that support it.

That helps keep the GPU busy. It still leaves a problem: Ben's long prompt can take over a step while Ada is waiting for her next token. We need a way to interrupt the reading without losing the work already done.

Chunked prefill does that by splitting the prompt into pieces. Read part of Ben's document, write another token for Ada, then go back to Ben. Ada gets a steadier answer. Ben might wait longer for his first token than he would if the GPU read his whole document at once. Smaller chunks give the scheduler more chances to switch jobs, but switching also has a cost.

So there isn't one setting called “faster.” Give new prompts more GPU time and their answers start sooner. Give ongoing answers more time and they arrive more smoothly. The right balance depends on what people are doing with the service. A chatbot and a document summarizer will not see the same mix of requests.

## What if the jobs ran on different GPUs?

Another approach is to put prefill and decode on different GPUs. A prefill GPU reads prompts and builds their KV caches. A decode GPU receives the resulting state and produces answers. The phases no longer interrupt each other on the same device. They can also use different batching and parallelism choices, because a large prompt and a stream of single token steps do not need identical configurations.

Of course, the decode GPU needs the KV cache built during prefill. That state has to travel between the GPUs. For a long prompt, there's a lot to move. If the transfer is slow, the separation stops helping. [DistServe](https://arxiv.org/abs/2401.09670) accounts for the connection between the GPUs when placing the two phases. Its reported gains depend on the models, traffic, and latency targets it tested.

There is another cost that is easy to miss. A request may arrive in a burst with many others. Dedicating too much capacity to prefill can leave decode GPUs crowded when those requests begin writing. Dedicating too much to decode can leave new prompts queued. The best allocation changes with the mix of prompt lengths, answer lengths, and arrival rates. A system with predictable traffic has an easier planning problem than one where a long document suddenly lands among hundreds of short chats.

## How would you tell if it helped?

Start with a trace of real requests. For each one, record its prompt length, output length, arrival time, first token time, and the intervals between later tokens. Record GPU memory use and the number of active requests alongside those times. A mean latency is not enough. Look at the slow end of the distribution, where long prompts and crowded periods show up.

Then compare policies under the same trace. One policy can give prefill large uninterrupted steps. Another can split prefill into chunks. A third can move it to separate hardware. Keep the model, sampling settings, and request stream fixed. Measure both clocks and total work completed within the latency targets. That last number is often more useful than raw tokens per second: it counts the requests that were actually served at an acceptable pace.

The interesting part is that both requests use the same model. Yet changing when and where the work runs changes how fast each person gets an answer. To understand an inference server, I would start with those two clocks: how long until the first token, and how long between the ones after it.
