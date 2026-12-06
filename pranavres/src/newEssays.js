import twoClocks from './essays/two-clocks.md?raw';
import cacheBudget from './essays/cache-budget.md?raw';
import exactGuessing from './essays/exact-guessing.md?raw';

const essays = [
  {
    slug: 'two-clocks-of-inference',
    title: 'Why fast LLMs still make you wait',
    summary: 'The wait before an answer and the pauses during it come from different work.',
    diagram: 'two-clocks',
    body: twoClocks,
  },
  {
    slug: 'kv-cache-serving',
    title: 'Why long conversations fill a GPU',
    summary: 'The model stays the same size. Its memory for each conversation does not.',
    diagram: 'vllm',
    body: cacheBudget,
  },
  {
    slug: 'speculative-decoding',
    title: 'How a small model can guess ahead for a large one',
    summary: 'A correction rule keeps the large model’s output probabilities intact.',
    diagram: 'speculative',
    body: exactGuessing,
  },
];

export const newEssays = essays.map((essay) => ({
  ...essay,
  readTime: Math.ceil(essay.body.trim().split(/\s+/).length / 200),
}));
