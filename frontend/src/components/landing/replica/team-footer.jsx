'use client';

import { useAuthModal } from '../../auth/AuthModalContext';
import { teamCredits } from '../../../lib/team-credits.mjs';
import { Brand } from './replica-ui.jsx';

export default function TeamFooter({ variant = 'landing' }) {
  const { openAuthModal } = useAuthModal();
  const { event, teamName, members } = teamCredits;

  return (
    <footer className={'team-footer team-footer-' + variant} aria-label="BriefResolve credits">
      <div className="team-footer-inner">
        {variant === 'landing' && (
          <div className="team-footer-navigation">
            <Brand />
            <nav aria-label="Footer navigation">
              <a href="#how-it-works">How it works</a>
              <button
                type="button"
                className="team-footer-link-btn"
                onClick={() => openAuthModal('login')}
              >
                Sign in
              </button>
            </nav>
          </div>
        )}
        <div className="team-footer-credits">
          <div className="team-footer-attribution">
            {teamName && (
              <p className="team-footer-team">
                Built by <strong>{teamName}</strong>
              </p>
            )}
            <p className="team-footer-event">{teamName ? event : 'Built for ' + event}</p>
          </div>
          {members.length > 0 && (
            <ul className="team-footer-members" aria-label="Team members">
              {members.map(({ name, role }) => (
                <li key={name}>
                  {name}
                  {role && <span className="team-footer-role">({role})</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </footer>
  );
}
