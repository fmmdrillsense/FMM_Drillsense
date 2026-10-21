import { useEffect } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import "@/components/home/home.css";
import HomeNav from "@/components/home/HomeNav";
import HomeFooter from "@/components/home/HomeFooter";
import { LEGAL_DOCS, LEGAL_ORDER, LEGAL_VERSION } from "@/lib/legalContent";
import usePageMeta from "@/lib/usePageMeta";

/** Public legal pages: /legal/terms, /legal/privacy, /legal/aup, /legal/safety, /legal/dpa */
export default function Legal() {
  const { doc } = useParams();
  const content = LEGAL_DOCS[doc];
  usePageMeta({
    title: content ? `${content.title} · FMM DrillSense` : undefined,
    description: content?.summary,
    path: `/legal/${doc}`,
  });
  useEffect(() => {
    if (content) window.scrollTo(0, 0);
  }, [content]);
  if (!content) return <Navigate to="/legal/terms" replace />;

  return (
    <div className="ds-home" id="top" tabIndex={-1}>
      <div id="ds-top-sentinel" className="ds-sentinel" aria-hidden="true" />
      <HomeNav />
      <main className="ds-legal">
        <div className="ds-shell ds-legal__grid">
          <aside className="ds-legal__nav" aria-label="Legal documents">
            <p className="ds-eyebrow">Legal</p>
            <ul>
              {LEGAL_ORDER.map((key) => (
                <li key={key}><Link to={`/legal/${key}`} aria-current={key === doc ? "page" : undefined} className={key === doc ? "is-active" : ""}>{LEGAL_DOCS[key].title}</Link></li>
              ))}
            </ul>
          </aside>
          <article className="ds-legal__doc">
            <h1>{content.title}</h1>
            <p className="ds-legal__meta">Version {LEGAL_VERSION} · {content.summary}</p>
            {content.sections.map(([heading, body]) => (
              <section key={heading}>
                <h2>{heading}</h2>
                <p>{body}</p>
              </section>
            ))}
          </article>
        </div>
      </main>
      <HomeFooter />
    </div>
  );
}
