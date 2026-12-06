const diagrams = {
  'two-clocks': {
    caption: 'Illustrative schedule. Smaller prefill chunks leave room for decode steps between them.',
    content: (
      <>
        <text x="16" y="28">Without chunks</text>
        <rect x="16" y="42" width="152" height="34" rx="3" className="diagram-accent" />
        <text x="92" y="64" textAnchor="middle">Read prompt</text>
        <rect x="172" y="42" width="332" height="34" rx="3" className="diagram-light" />
        <text x="338" y="64" textAnchor="middle">Answer waits</text>
        <text x="16" y="108">With chunks</text>
        {[
          ['Read', 'diagram-accent'],
          ['Write', 'diagram-light'],
          ['Read', 'diagram-accent'],
          ['Write', 'diagram-light'],
          ['Read', 'diagram-accent'],
          ['Write', 'diagram-light'],
        ].map(([label, style], i) => (
          <g key={i}>
            <rect x={16 + i * 82} y="121" width="76" height="34" rx="3" className={style} />
            <text x={54 + i * 82} y="143" textAnchor="middle">{label}</text>
          </g>
        ))}
      </>
    ),
  },
  kv: {
    caption: 'Each new token adds keys and values to the saved history.',
    content: (
      <>
        <text x="16" y="28">Generated tokens</text>
        {['The', 'train', 'arrived', 'today'].map((token, index) => (
          <g key={token}>
            <rect x={16 + index * 120} y="42" width="104" height="36" rx="3" className="diagram-light" />
            <text x={68 + index * 120} y="65" textAnchor="middle">{token}</text>
            <path d={`M${68 + index * 120} 79v20`} className="diagram-line" />
            <rect x={16 + index * 120} y="100" width="48" height="35" rx="3" className="diagram-accent" />
            <rect x={72 + index * 120} y="100" width="48" height="35" rx="3" className="diagram-accent" />
            <text x={40 + index * 120} y="123" textAnchor="middle">K</text>
            <text x={96 + index * 120} y="123" textAnchor="middle">V</text>
          </g>
        ))}
        <text x="16" y="158" className="diagram-note">Saved for the next token →</text>
      </>
    ),
  },
  vllm: {
    caption: 'One request’s cache blocks stay in token order, even when the GPU stores them in separate slots.',
    content: (
      <>
        <text x="16" y="28">Request A, token order</text>
        {['A1', 'A2', 'A3'].map((block, i) => (
          <g key={block}>
            <rect x={220 + i * 92} y="9" width="76" height="30" rx="3" className="diagram-accent" />
            <text x={258 + i * 92} y="29" textAnchor="middle">{block}</text>
          </g>
        ))}
        <text x="16" y="82">Block table</text>
        <text x="220" y="82">A1 → 4</text>
        <text x="313" y="82">A2 → 1</text>
        <text x="406" y="82">A3 → 5</text>
        <text x="16" y="129">GPU slots</text>
        {['A2', 'free', 'B1', 'A1', 'A3'].map((block, i) => (
          <g key={i}>
            <rect x={176 + i * 67} y="110" width="61" height="34" rx="3" className={block.startsWith('A') ? 'diagram-accent' : 'diagram-light'} />
            <text x={206 + i * 67} y="132" textAnchor="middle">{block}</text>
            <text x={206 + i * 67} y="163" textAnchor="middle" className="diagram-note">{i + 1}</text>
          </g>
        ))}
      </>
    ),
  },
  speculative: {
    caption: 'The target accepts the first two draft tokens, replaces the third, and discards the fourth.',
    content: (
      <>
        <text x="16" y="29">Small model drafts</text>
        {['The', 'train', 'left', 'late'].map((token, i) => (
          <g key={token}>
            <rect x={156 + i * 86} y="12" width="75" height="32" rx="3" className="diagram-light" />
            <text x={193 + i * 86} y="33" textAnchor="middle">{token}</text>
          </g>
        ))}
        <text x="16" y="88">Large model checks</text>
        {['accept', 'accept', 'replace', 'discard'].map((label, i) => (
          <g key={i}>
            <rect x={156 + i * 86} y="69" width="75" height="32" rx="3" className={i < 2 ? 'diagram-accent' : 'diagram-light'} />
            <text x={193 + i * 86} y="90" textAnchor="middle">{label}</text>
          </g>
        ))}
        <text x="16" y="145" className="diagram-note">Correction is sampled at the first rejected position.</text>
      </>
    ),
  },
  flash: {
    caption: 'Ordinary attention writes a full score matrix. FlashAttention processes tiles on chip.',
    content: (
      <>
        <text x="16" y="27">Full score matrix</text>
        {Array.from({ length: 5 }, (_, row) => Array.from({ length: 5 }, (_, col) => (
          <rect key={`${row}-${col}`} x={20 + col * 25} y={42 + row * 22} width="21" height="18" className="diagram-light" />
        )))}
        <text x="16" y="165" className="diagram-note">Written to GPU memory</text>
        <path d="M204 92h65" className="diagram-line" />
        <path d="m261 86 8 6-8 6" className="diagram-line" />
        <text x="318" y="27">Small tiles</text>
        {Array.from({ length: 2 }, (_, row) => Array.from({ length: 2 }, (_, col) => (
          <rect key={`${row}-${col}`} x={323 + col * 52} y={57 + row * 42} width="43" height="34" className="diagram-accent" />
        )))}
        <text x="318" y="165" className="diagram-note">Kept on chip</text>
      </>
    ),
  },
  moe: {
    caption: 'A router selects two experts for this token. Shared experts run for every token.',
    content: (
      <>
        <rect x="16" y="65" width="72" height="35" rx="3" className="diagram-light" />
        <text x="52" y="88" textAnchor="middle">Token</text>
        <path d="M52 100v43h397v-43" className="diagram-line" />
        <path d="M88 82h50" className="diagram-line" />
        <rect x="138" y="65" width="72" height="35" rx="3" className="diagram-accent" />
        <text x="174" y="88" textAnchor="middle">Router</text>
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <path d={`M210 82 276 ${27 + i * 39}`} className="diagram-line" />
            <rect x="276" y={10 + i * 39} width="88" height="32" rx="3" className={i < 2 ? 'diagram-accent' : 'diagram-light'} />
            <text x="320" y={31 + i * 39} textAnchor="middle">Expert {i + 1}</text>
          </g>
        ))}
        <rect x="399" y="65" width="100" height="35" rx="3" className="diagram-accent" />
        <text x="449" y="88" textAnchor="middle">Shared</text>
        <text x="16" y="163" className="diagram-note">Selected experts: 1 and 2</text>
      </>
    ),
  },
  mla: {
    caption: 'Full keys and values per head become one shared latent vector plus positional data.',
    content: (
      <>
        <text x="16" y="28">Standard cache for one token</text>
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <rect x={18 + i * 58} y="47" width="52" height="78" rx="3" className="diagram-light" />
            <text x={44 + i * 58} y="79" textAnchor="middle">K</text>
            <text x={44 + i * 58} y="103" textAnchor="middle">V</text>
          </g>
        ))}
        <path d="M265 88h42" className="diagram-line" />
        <path d="m299 82 8 6-8 6" className="diagram-line" />
        <text x="337" y="28">MLA cache</text>
        <rect x="338" y="47" width="95" height="78" rx="3" className="diagram-accent" />
        <text x="385" y="78" textAnchor="middle">Shared</text>
        <text x="385" y="101" textAnchor="middle">latent</text>
        <rect x="442" y="47" width="58" height="78" rx="3" className="diagram-light" />
        <text x="471" y="77" textAnchor="middle">Pos.</text>
        <text x="471" y="100" textAnchor="middle">key</text>
        <text x="16" y="161" className="diagram-note">The drawing shows structure, not exact byte ratios.</text>
      </>
    ),
  },
};

export default function EssayDiagram({ type }) {
  const diagram = diagrams[type];
  if (!diagram) return null;

  return (
    <figure className="essay-diagram">
      <div className="diagram-scroll">
        <svg viewBox="0 0 520 180" role="img" aria-label={diagram.caption}>
          {diagram.content}
        </svg>
      </div>
      <figcaption>{diagram.caption}</figcaption>
    </figure>
  );
}
