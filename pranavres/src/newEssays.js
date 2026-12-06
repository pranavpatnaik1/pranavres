import twoClocks from './essays/two-clocks.md?raw';
import cacheBudget from './essays/cache-budget.md?raw';
import exactGuessing from './essays/exact-guessing.md?raw';

const essays = [
  {
    slug: 'two-clocks-of-inference',
    title: 'The two clocks of an LLM server',
    summary: 'Why reading a prompt and writing an answer compete for GPU time.',
    diagram: 'two-clocks',
    body: twoClocks,
  },
  {
    slug: 'kv-cache-serving',
    title: 'The KV cache is a serving problem',
    summary: 'A growing cache sets the limit on how many conversations a GPU can handle.',
    diagram: 'vllm',
    body: cacheBudget,
  },
  {
    slug: 'speculative-decoding',
    title: 'How a model can guess ahead without changing its answer',
    summary: 'The acceptance rule that makes speculative decoding exact.',
    diagram: 'speculative',
    body: exactGuessing,
  },
];

export const newEssays = essays.map((essay) => ({
  ...essay,
  readTime: Math.ceil(essay.body.trim().split(/\s+/).length / 200),
}));
