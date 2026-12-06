import { Link } from 'react-router-dom';
import { WritingList } from './Writing';
import { projects } from './projects';

export default function Home() {
  return (
    <>
      <div className="intro">
        <p>Hi, I’m Pranav. I study computer science at the University of Toronto and currently work as a software engineering intern at NVIDIA.</p>
        <p>I post <a href="https://instagram.com/pranavpatnaik_">online</a> sometimes.</p>
        <p> You can find my work on <a href="https://github.com/pranavpatnaik1">GitHub</a> or reach me on <a href="https://x.com/pranavpatnaik_">X</a>.</p>
      </div>
      <section className="home-writings" aria-labelledby="home-writings">
        <h2 id="home-writings"><Link className="section-link" to="/essays">Essays</Link></h2>
        <WritingList limit={3} />
      </section>
      <section className="home-projects" aria-labelledby="home-projects">
        <h2 id="home-projects"><Link className="section-link" to="/projects">Projects</Link></h2>
        <ul className="project-list">
          {projects.map(({ name, slug, summary }) => (
            <li key={slug}>
              <Link to={`/projects/${slug}`}>{name}</Link>
              <p>{summary}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
