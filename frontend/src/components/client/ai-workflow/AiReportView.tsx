'use client';

import React from 'react';
import Link from 'next/link';
import { ClipboardList, Download, Printer, Users } from 'lucide-react';
import type { ClientProject } from '@/types/workspace';
import './ai-workflow.css';

export function AiReportView({ project }: { project: ClientProject }) {
  const report = project.aiWorkflow?.report;
  if (!report) return null;

  const yes = report.decisions.filter((item) => item.answer === 'yes');
  const no = report.decisions.filter((item) => item.answer === 'no');
  const kickoff = report.kickoffDecisions || [];

  function handleExportMarkdown() {
    if (!report) return;
    const text = `# ${report.title}

Analysis mode: ${report.mode === 'ai' ? 'AI analysis' : 'Standard analysis'}

## Current Request
${report.source}

## Requirements from the request
${
  report.confirmed.length
    ? report.confirmed
        .map(
          (item) =>
            `### ${item.title}\n> ${item.evidence}${item.acceptance ? `\n\n**Acceptance:** ${item.acceptance}` : ''}`
        )
        .join('\n\n')
    : 'Use the confirmed decisions below to define the first version.'
}

## Included in the first version
${
  yes.length
    ? yes.map((item) => `- **${item.scope}** — Acceptance: ${item.acceptance}`).join('\n')
    : '- The first version follows the original requirements.'
}

## Excluded or deferred
${
  no.length
    ? no.map((item) => `- ${item.scope}`).join('\n')
    : '- All proposed scope decisions were selected for inclusion.'
}

## Skills needed
${report.skills.length ? report.skills.map((s) => `- ${s}`).join('\n') : '- Review with a developer'}

## Details to verify
${
  report.assumptions.length
    ? report.assumptions.map((a) => `- ${a}`).join('\n')
    : '- Review timeline and costs before committing.'
}

## Developer kickoff decisions
${report.kickoffDecisions?.map(item => `- **${item.question}** ${item.decision === 'yes' ? 'Yes.' : 'No.'} ${item.resolution}`).join('\n') || '- No kickoff decisions recorded.'}
`;
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.packet.packetCode}-report.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="br-ai-flow">
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          marginBottom: 14,
        }}
      >
        <p className="muted">Review what will be handed to the developer.</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="button button-secondary" onClick={() => window.print()}>
            <Printer size={16} />
            Print / PDF
          </button>
          <button type="button" className="button button-secondary" onClick={handleExportMarkdown}>
            <Download size={16} />
            Download Markdown
          </button>
          <Link href={project.assignedDeveloperId ? `/client/projects/${project.id}?tab=kickoff` : `/client/dashboard?project=${encodeURIComponent(project.id)}`} className="button button-primary">
            <Users size={16} />
            {project.assignedDeveloperId ? 'Open kickoff review' : 'Choose a developer'}
          </Link>
        </div>
      </div>

      <div className="report-grid">
        <section className="panel report-main">
          {kickoff.length > 0 && <div className="report-section"><h2>Developer kickoff decisions</h2>
            <div className="report-items">{kickoff.map(item => <article key={item.id}>
              <strong>{item.question}</strong><blockquote>{item.requirement.evidence}</blockquote>
              {item.requirement.explanation && <small><b>Blocker note:</b> {item.requirement.explanation}</small>}
              <p>{item.decision === 'yes' ? 'Yes.' : 'No.'} {item.resolution}</p>
            </article>)}</div>
          </div>}
          <div className="report-section">
            <h2>Requirements from the request</h2>
            {report.confirmed.length ? (
              <div className="report-items">
                {report.confirmed.map((item, i) => (
                  <article key={i}>
                    <strong>{item.title}</strong>
                    <blockquote>{item.evidence}</blockquote>
                    {item.acceptance && (
                      <small>
                        <b>Acceptance:</b> {item.acceptance}
                      </small>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <p className="muted">
                Use the confirmed decisions below to define the first version.
              </p>
            )}
          </div>

          <div className="report-section">
            <h2>Included in the first version</h2>
            {yes.length ? (
              <div className="report-items">
                {yes.map((item) => (
                  <article key={item.prompt}>
                    <strong>{item.scope}</strong>
                    <small>
                      <b>Acceptance:</b> {item.acceptance}
                    </small>
                  </article>
                ))}
              </div>
            ) : (
              <p className="muted">The first version follows the original requirements.</p>
            )}
          </div>

          <div className="report-section">
            <h2>Excluded or deferred</h2>
            {no.length ? (
              <ul className="report-bullets">
                {no.map((item) => (
                  <li key={item.prompt}>{item.scope}</li>
                ))}
              </ul>
            ) : (
              <p className="muted">All proposed scope decisions were selected for inclusion.</p>
            )}
          </div>
        </section>

        <div className="report-aside">
          <section className="panel source-panel">
            <span className="feature-icon">
              <ClipboardList size={20} />
            </span>
            <h2>Delivery notes</h2>
            <span className="status">
              {report.mode === 'ai' ? 'AI analysis' : 'Standard analysis'}
            </span>
            <h3>Skills needed</h3>
            {report.skills.length ? (
              <ul className="report-bullets">
                {report.skills.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="muted">Review with a developer</p>
            )}
            <h3>Details to verify</h3>
            {report.assumptions.length ? (
              <ul className="report-bullets">
                {report.assumptions.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="muted">Review timeline and costs before committing.</p>
            )}
          </section>

          <section className="panel source-panel">
            <h2>Original request</h2>
            <blockquote>{report.source}</blockquote>
          </section>
        </div>
      </div>
    </div>
  );
}
