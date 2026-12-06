import { useEffect } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import Home from './Home';
import { Article, WritingIndex } from './Writing';
import { ProjectArticle, ProjectIndex } from './ProjectPages';
import './App.css';

function Page({ title, children }) {
  useEffect(() => {
    document.title = title ? `${title} | Pranav Patnaik` : 'Pranav Patnaik';
  }, [title]);

  return children;
}

function RoutePosition() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
    document.getElementById('main').focus({ preventScroll: true });
  }, [pathname]);

  return null;
}

function MissingPage() {
  return (
    <Page title="Page not found">
      <h1>Page not found</h1>
      <p><Link to="/essays">Browse the essays</Link> or <Link to="/">return home</Link>.</p>
    </Page>
  );
}

function LegacyWriting() {
  const { slug } = useParams();
  return <Navigate to={`/essays/${slug}`} replace />;
}

function SiteHeader() {
  const { pathname } = useLocation();

  return (
    <header className="site-header">
      {pathname === '/' ? (
        <h1 className="site-name">Pranav Patnaik</h1>
      ) : (
        <span className="site-name">Pranav Patnaik</span>
      )}
    </header>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <a className="skip-link" href="#main">Skip to content</a>
      <div className="site">
        <SiteHeader />

        <main id="main" tabIndex={-1}>
          <Routes>
            <Route index element={<Page><Home /></Page>} />
            <Route path="/essays" element={<Page title="Essays"><WritingIndex /></Page>} />
            <Route path="/essays/:slug" element={<Article />} />
            <Route path="/projects" element={<Page title="Projects"><ProjectIndex /></Page>} />
            <Route path="/projects/:slug" element={<ProjectArticle />} />
            <Route path="/writings" element={<Navigate to="/essays" replace />} />
            <Route path="/writings/:slug" element={<LegacyWriting />} />
            <Route path="/home" element={<Navigate to="/" replace />} />
            <Route path="/blog/*" element={<Navigate to="/essays" replace />} />
            <Route path="/resume" element={<Navigate to="/" replace />} />
            <Route path="*" element={<MissingPage />} />
          </Routes>
        </main>
        <RoutePosition />

      </div>
    </BrowserRouter>
  );
}
