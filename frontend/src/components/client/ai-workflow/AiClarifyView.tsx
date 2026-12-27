'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileCheck2,
  LoaderCircle,
  TriangleAlert,
  X,
} from 'lucide-react';
import type { ClientProject } from '@/types/workspace';
import { useClientWorkspace } from '@/hooks/useClientWorkspace';
import './ai-workflow.css';

interface AiClarifyViewProps {
  project: ClientProject;
  onReportSaved: () => void;
}

export function AiClarifyView({ project, onReportSaved }: AiClarifyViewProps) {
  const { saveAiAnswer, saveAiReport } = useClientWorkspace();
  const workflow = project.aiWorkflow!;
  const questions = workflow.analysis.questions;

  const firstUnanswered = questions.findIndex((q) => !workflow.answers[q.id]);
  const [index, setIndex] = useState(Math.max(0, firstUnanswered));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [stale, setStale] = useState(false);

  if (workflow.report) {
    return (
      <div className="br-ai-flow">
        <div className="panel" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 750 }}>Project report is ready</h2>
            <p className="muted" style={{ marginTop: 4 }}>
              All {questions.length} clarification decisions have been answered and saved to your Project Packet.
            </p>
          </div>
          <button type="button" className="button button-primary" onClick={onReportSaved}>
            <FileCheck2 size={17} />
            View Project Report
          </button>
        </div>
      </div>
    );
  }

  const question = questions[index];
  const answered = Object.keys(workflow.answers).length;
  const total = questions.length;
  const choice = question ? workflow.answers[question.id] : undefined;

  async function handleAnswer(value: 'yes' | 'no') {
    if (!question || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/ai/clarify/${encodeURIComponent(project.id)}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rev: workflow.rev,
          questionId: question.id,
          value,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStale(res.status === 409);
        setError(data.error || 'Could not save your answer. Please try again.');
        return;
      }
      saveAiAnswer(project.id, question.id, value, data.rev ?? workflow.rev + 1);
      if (index < total - 1) setIndex(index + 1);
    } catch {
      setError('Could not connect to save your answer. Please retry.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveReport() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/ai/clarify/${encodeURIComponent(project.id)}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rev: workflow.rev }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.report) {
        setStale(res.status === 409);
        setError(data.error || 'Could not save the project report. Please try again.');
        return;
      }
      saveAiReport(project.id, data.report, data.rev ?? workflow.rev + 1);
      onReportSaved();
    } catch {
      setError('Could not connect to save the project report. Please retry.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="br-ai-flow">
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
        <div>
          <p className="muted">
            Choose Yes or No for each scope decision. Your answers are saved as you go.
          </p>
        </div>
        <span className="status">
          {workflow.analysis.mode === 'ai' ? 'AI analysis' : 'Standard analysis'}
        </span>
      </div>

      {error && (
        <div className="error" role="alert" style={{ marginBottom: 12 }}>
          <TriangleAlert size={17} />
          <span>{error}</span>
          {stale && <button type="button" className="font-semibold underline" onClick={() => window.location.reload()}>Reload the latest brief</button>}
        </div>
      )}

      {question && (
        <div className="clarification-grid">
          <section className="panel question-panel">
            <div className="question-progress" aria-live="polite">
              <strong>
                Question {index + 1} of {total}
              </strong>
              <span>{answered} answered</span>
            </div>
            <progress max={total} value={answered} aria-label="Questions answered" />
            <motion.div
              key={question.id}
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.22 }}
              className="question-body"
            >
              <h2>{question.prompt}</h2>
              <p>{question.reason}</p>
              <div className="answer-options" role="group" aria-label="Choose your answer">
                <button
                  type="button"
                  className={'answer-option' + (choice === 'yes' ? ' answer-selected' : '')}
                  aria-pressed={choice === 'yes'}
                  onClick={() => handleAnswer('yes')}
                  disabled={busy}
                >
                  <Check size={21} />
                  <span>
                    <strong>Yes</strong>
                    <small>{question.yesScope}</small>
                  </span>
                </button>
                <button
                  type="button"
                  className={'answer-option' + (choice === 'no' ? ' answer-selected' : '')}
                  aria-pressed={choice === 'no'}
                  onClick={() => handleAnswer('no')}
                  disabled={busy}
                >
                  <X size={21} />
                  <span>
                    <strong>No</strong>
                    <small>{question.noScope}</small>
                  </span>
                </button>
              </div>
            </motion.div>
            <div className="question-actions">
              <button
                type="button"
                className="button button-secondary"
                onClick={() => setIndex(Math.max(0, index - 1))}
                disabled={index === 0 || busy}
              >
                <ChevronLeft size={17} />
                Previous
              </button>
              {answered === total ? (
                <button
                  type="button"
                  className="button button-primary"
                  disabled={busy}
                  onClick={handleSaveReport}
                >
                  {busy ? <LoaderCircle className="spin" size={17} /> : <FileCheck2 size={17} />}
                  {busy ? 'Saving report…' : 'Save project report'}
                </button>
              ) : (
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={!choice || busy}
                  onClick={() =>
                    setIndex(
                      index === total - 1
                        ? Math.max(
                            0,
                            questions.findIndex((item) => !workflow.answers[item.id])
                          )
                        : index + 1
                    )
                  }
                >
                  {index === total - 1 ? 'Review unanswered' : 'Next'}
                  <ChevronRight size={17} />
                </button>
              )}
            </div>
          </section>

          <aside className="panel source-panel">
            <span className="feature-icon">
              <ClipboardList size={19} />
            </span>
            <h2>Original request</h2>
            <blockquote>{workflow.source}</blockquote>
            <h3>Review questions</h3>
            <div className="question-dots">
              {questions.map((item, i) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => setIndex(i)}
                  disabled={busy}
                  aria-label={
                    'Question ' + (i + 1) + (workflow.answers[item.id] ? ', answered' : ', open')
                  }
                  aria-current={i === index ? 'step' : undefined}
                  className={workflow.answers[item.id] ? 'dot-answered' : ''}
                >
                  {workflow.answers[item.id] ? <Check size={14} /> : i + 1}
                </button>
              ))}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
