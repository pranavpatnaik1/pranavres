import { useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { Link, useParams } from 'react-router-dom';
import BackArrow from './BackArrow';
import { projects } from './projects';

export function ProjectIndex() {
  return (
    <>
      <div className="page-heading">
        <h1>Projects</h1>
        <BackArrow to="/" label="Back to home" />
      </div>
      <ul className="entry-list">
        {projects.map(({ name, slug, summary }) => (
          <li key={slug}>
            <Link className="entry" to={`/projects/${slug}`}>
              <span className="entry-title">{name}</span>
              <p>{summary}</p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export function ProjectArticle() {
  const { slug } = useParams();
  const project = projects.find((entry) => entry.slug === slug);

  useEffect(() => {
    document.title = `${project?.name ?? 'Project not found'} | Pranav Patnaik`;
  }, [project]);

  if (!project) {
    return <p>Project not found. <Link to="/projects">Browse projects</Link>.</p>;
  }

  return (
    <article className="article">
      <header className="article-header">
        <div className="article-title-row">
          <h1>{project.name}</h1>
          <BackArrow to="/projects" label="Back to projects" />
        </div>
        <p className="article-summary">{project.summary}</p>
        <a className="project-repo" href={project.repo}>View repository</a>
      </header>
      <div className="prose"><ReactMarkdown>{project.body}</ReactMarkdown></div>
      <footer className="report-footer">This report is unfinished.</footer>
    </article>
  );
}
