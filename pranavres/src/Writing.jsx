import { useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { Link, useParams } from 'react-router-dom';
import BackArrow from './BackArrow';
import EssayDiagram from './EssayDiagram';
import { writings } from './writings';

export function WritingList({ limit }) {
  return (
    <ul className="entry-list">
      {writings.slice(0, limit).map(({ slug, title, summary }) => (
        <li key={slug}>
          <Link className="entry" to={`/essays/${slug}`}>
            <div>
              <span className="entry-title">{title}</span>
              {summary && <p>{summary}</p>}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function WritingIndex() {
  return (
    <>
      <div className="page-heading">
        <h1>Essays</h1>
        <BackArrow to="/" label="Back to home" />
      </div>
      <WritingList />
    </>
  );
}

export function Article() {
  const { slug } = useParams();
  const writing = writings.find((entry) => entry.slug === slug);

  useEffect(() => {
    document.title = `${writing?.title ?? 'Essay not found'} | Pranav Patnaik`;
  }, [writing]);

  if (!writing) {
    return (
      <>
        <h1>Essay not found</h1>
        <p><Link to="/essays">Browse all essays</Link>.</p>
      </>
    );
  }

  return (
    <article className="article">
      <header className="article-header">
        <div className="article-title-row">
          <h1>{writing.title}</h1>
          <BackArrow to="/essays" label="Back to essays" />
        </div>
        {writing.summary && <p className="article-summary">{writing.summary}</p>}
        {writing.readTime && <p className="article-read-time">{writing.readTime} min read</p>}
      </header>
      {writing.diagram && <EssayDiagram type={writing.diagram} />}
      <div className="prose">
        <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{writing.body}</ReactMarkdown>
      </div>
    </article>
  );
}
