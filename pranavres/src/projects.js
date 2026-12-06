export const projects = [
  {
    name: 'CircuitMaker',
    slug: 'circuitmaker',
    summary: 'Turning a room scan into a racing circuit.',
    repo: 'https://github.com/pranavpatnaik1/GaussianCircuit',
    body: [
      'CircuitMaker starts with a simple question: can you turn the room you are standing in into a racing circuit? The room has furniture, walls, and awkward gaps. A track has to fit through all of that, close into a loop, and leave enough space for a car to pass.',
      '## From photos to a room',
      'The capture flow pairs a phone with a laptop. You take overlapping photos on the phone, and the laptop receives them as one session. The reconstruction pipeline prepares the images, then uses COLMAP and OpenMVS to build a point cloud and mesh when those tools are available. The result gives the planner something more concrete than a hand drawn floor plan.',
      '## Finding a circuit',
      'The planner reads a measured scene and searches a defined family of closed loops. It treats unknown space as blocked, checks clearance along the entire route, and writes a report with an SVG preview. That last check matters. A loop that looks fine from above can still clip a table leg or squeeze through a gap the car cannot clear.',
      'The route search is deliberately limited. If it finds nothing, it reports that no candidate was found in its current search, not that the room is impossible to race in. The next step is to test whether a car can actually drive the route. Geometry gets us a plausible circuit. Vehicle dynamics will tell us whether it works as a race.',
    ].join('\n\n'),
  },
  {
    name: 'ForgeRT',
    slug: 'forgert',
    summary: 'A mini LLM inference engine from scratch.',
    repo: 'https://github.com/pranavpatnaik1/forgeRT',
    body: [
      'ForgeRT is a mini LLM inference engine in progress, built from scratch. It will take a prompt through token generation with the model operations and memory use visible at every step.',
      '## Starting with a reference',
      'The local implementation starts with a Python reference. It has implementations of linear layers and RMS normalization, tests for those operations, and a script that runs TinyLlama through Hugging Face to inspect its token IDs, logits, and model dimensions. That gives ForgeRT a known output to check against as the rest of the model comes together.',
      '## What comes next',
      'The full model path, weight loading, and token generation are still being built. Once those pieces work, the interesting measurements are straightforward: how much the KV cache grows with context, how long each token takes, and where the GPU spends its time. I will put the implementation and the numbers here as they become real.',
    ].join('\n\n'),
  },
];
