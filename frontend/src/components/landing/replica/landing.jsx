'use client';

import '@fontsource-variable/manrope';
import './landing.css';
import Image from 'next/image';
import { useState } from 'react';
import { useAuthModal } from '../../auth/AuthModalContext';
import {
  motion,
  MotionConfig,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  CircleHelp,
  ClipboardList,
  Code2,
  FileCheck2,
  Menu,
  MessageSquareText,
  Send,
  X,
} from 'lucide-react';
import FeaturesStory from './features-story.jsx';
import TeamFooter from './team-footer.jsx';
import { Brand } from './replica-ui.jsx';

const ease = [0.22, 1, 0.36, 1];
const reveal = {
  hidden: { opacity: 0, y: 22 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.64, ease } },
};
const stagger = { hidden: {}, shown: { transition: { staggerChildren: 0.09 } } };
const viewport = { once: true, amount: 0.15, margin: '0px 0px -18px 0px' };
const steps = [
  {
    icon: MessageSquareText,
    title: 'Describe the project',
    detail: 'Start with the request as the client wrote it.',
    color: 'blue',
  },
  {
    icon: CircleHelp,
    title: 'Answer precise questions',
    detail: 'Make one decision at a time and see how each answer changes scope.',
    color: 'amber',
  },
  {
    icon: FileCheck2,
    title: 'Review the saved brief',
    detail: 'Verify the source, agreed decisions, and acceptance criteria before sharing.',
    color: 'teal',
  },
  {
    icon: Send,
    title: 'Send it to a developer',
    detail: 'Compare matching skills and confirm who receives the report.',
    color: 'navy',
  },
];
const faq = [
  [
    'Can I use my own request?',
    'Yes. Paste an email, chat message, or your own project notes. The questions are generated from the request you enter.',
  ],
  [
    'What does the selected developer see?',
    'They receive the saved report, the original request, and your scope decisions in a private inbox after you confirm the handoff.',
  ],
  [
    'How do developers appear in matches?',
    'Developers publish their specialty, skills, and availability. BriefResolve compares those skills with the requirements in each saved report.',
  ],
];
const links = [
  ['Product', '#product'],
  ['Features', '#features'],
  ['How it works', '#how-it-works'],
  ['For teams', '#roles'],
];

function Reveal({ as = 'div', className, group = false, children }) {
  const reduced = useReducedMotion();
  const Element = motion[as];
  return (
    <Element
      className={className}
      variants={group ? stagger : reveal}
      initial={reduced ? false : 'hidden'}
      whileInView="shown"
      viewport={viewport}
    >
      {children}
    </Element>
  );
}

function Graph() {
  const nodes = [
    { slug: 'message', label: 'Client Message', icon: MessageSquareText },
    { slug: 'req', label: 'Requirements', image: 'requirements', size: 107 },
    { slug: 'ask', label: 'Clarifications', icon: CircleHelp },
    { slug: 'brief', label: 'Project Brief', image: 'verified-brief', size: 170 },
    { slug: 'evidence', label: 'Evidence Check', image: 'evidence', size: 106 },
    { slug: 'scope', label: 'Project Scope', image: 'scope', size: 103 },
  ];
  const reduced = useReducedMotion();
  return (
    <motion.div
      className="hero-graph"
      aria-label="A client message becomes a project brief"
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      <motion.div
        className="graph-connection"
        initial={reduced ? false : { opacity: 0, scaleX: 0.72 }}
        animate={{ opacity: 1, scaleX: 1 }}
        transition={{ duration: 0.9, ease }}
      >
        <i />
        <i />
        <i />
        <i />
        <i />
      </motion.div>
      {nodes.map(({ slug, label, image, size, icon: Icon }, index) => (
        <div className={'graph-node graph-' + slug} key={slug}>
          <motion.div
            className="graph-object"
            initial={reduced ? false : { opacity: 0, y: 12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.055 * index, ease }}
          >
            {image ? (
              <Image
                src={'/illustrations/' + image + '.png'}
                alt=""
                width={size}
                height={size}
                priority
              />
            ) : (
              <span className="graph-symbol">
                <Icon size={28} />
              </span>
            )}
          </motion.div>
          <span>{label}</span>
        </div>
      ))}
    </motion.div>
  );
}

export default function Landing() {
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { openAuthModal } = useAuthModal();
  const reduced = useReducedMotion();
  const { scrollY, scrollYProgress } = useScroll();
  useMotionValueEvent(scrollY, 'change', (value) => setScrolled(value > 22));

  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.45, ease }}>
      <div className="br-replica-landing">
        <a className="skip" href="#main">
          Skip to content
        </a>
        {!reduced && (
          <motion.div
            className="page-scroll-progress"
            style={{ scaleX: scrollYProgress }}
            aria-hidden="true"
          />
        )}
        <header className={'marketing-nav' + (scrolled ? ' marketing-nav-scrolled' : '')}>
          <Brand />
          <nav
            className={'marketing-links' + (menu ? ' links-open' : '')}
            aria-label="Main navigation"
          >
            {links.map(([name, href]) => (
              <a key={name} href={href} onClick={() => setMenu(false)}>
                {name}
              </a>
            ))}
          </nav>
          <div className="nav-actions">
            <button
              type="button"
              className="marketing-signin"
              onClick={() => openAuthModal('login')}
            >
              Sign in
            </button>
            <button
              type="button"
              className="button button-navy button-small"
              onClick={() => openAuthModal('signup')}
            >
              Get started
            </button>
            <button
              className="icon-button marketing-menu"
              onClick={() => setMenu(!menu)}
              aria-expanded={menu}
              aria-label={menu ? 'Close navigation' : 'Open navigation'}
            >
              {menu ? <X size={20} /> : <Menu size={21} />}
            </button>
          </div>
        </header>
        <main id="main">
          <section className="hero" aria-labelledby="hero-title">
            <Graph />
            <motion.div
              className="hero-copy"
              initial={reduced ? false : { opacity: 0, y: 14, filter: 'blur(5px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.76, delay: 0.12, ease }}
            >
              <h1 id="hero-title">
                Turn messy messages
                <br />
                into clear project briefs.
              </h1>
              <p>
                Turn a client request into an agreed scope. Answer the questions that change the
                work, then share a clear brief with the developer you choose.
              </p>
              <div className="marketing-actions">
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => openAuthModal('signup')}
                >
                  Start building clear briefs <ArrowRight size={16} />
                </button>
                <a className="button button-secondary" href="#how-it-works">
                  Explore how it works
                </a>
              </div>
            </motion.div>
          </section>

          <section className="intro-section" id="product">
            <div className="intro-card intro-left" aria-hidden="true">
              <MessageSquareText />
              <i />
              <i />
              <i />
            </div>
            <div className="intro-card intro-right" aria-hidden="true">
              <ClipboardList />
              <i />
              <i />
              <i />
            </div>
            <div className="intro-card intro-lower" aria-hidden="true">
              <Check />
              <i />
              <i />
            </div>
            <Reveal className="section-copy intro-copy">
              <h2>
                From “Can you build this?”
                <br />
                to a project with a plan.
              </h2>
              <p>
                Start with the original request. BriefResolve keeps what’s clear, asks about what’s
                missing, and puts the answers into a report a developer can use.
              </p>
              <a className="button button-primary" href="#features">
                Explore the product <ArrowDown size={16} />
              </a>
            </Reveal>
          </section>

          <FeaturesStory />

          <section className="workflow-section" id="how-it-works" aria-labelledby="workflow-heading">
            <Reveal as="header" className="section-copy">
              <h2 id="workflow-heading">How it works</h2>
            </Reveal>
            <Reveal as="ol" className="workflow-list" group>
              {steps.map(({ icon: Icon, title, detail, color }) => (
                <motion.li key={title} variants={reveal}>
                  <span className={'feature-icon ' + color}>
                    <Icon size={22} aria-hidden="true" />
                  </span>
                  <h3>{title}</h3>
                  <p>{detail}</p>
                </motion.li>
              ))}
            </Reveal>
          </section>

          <section className="roles-section" id="roles">
            <div className="section-wrap">
              <Reveal as="header" className="section-copy">
                <h2>One brief. Two workspaces.</h2>
              </Reveal>
              <Reveal className="roles-grid" group>
                <motion.article className="landing-role" variants={reveal}>
                  <span className="feature-icon">
                    <BriefcaseBusiness size={23} />
                  </span>
                  <h3>For clients</h3>
                  <p>
                    Clarify the request, decide what’s in scope, and select a developer who can
                    deliver it.
                  </p>
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => openAuthModal('signup', 'client')}
                  >
                    Create a client account <ArrowRight size={16} />
                  </button>
                </motion.article>
                <motion.article className="landing-role" variants={reveal}>
                  <span className="feature-icon teal">
                    <Code2 size={23} />
                  </span>
                  <h3>For developers</h3>
                  <p>
                    Publish your skills and availability, then review complete briefs in your
                    private inbox.
                  </p>
                  <button
                    type="button"
                    className="link-button"
                    onClick={() => openAuthModal('signup', 'developer')}
                  >
                    Create a developer account <ArrowRight size={16} />
                  </button>
                </motion.article>
              </Reveal>
            </div>
          </section>

          <section className="faq-section section-wrap">
            <Reveal as="header" className="section-copy">
              <h2>Common questions</h2>
            </Reveal>
            <Reveal className="faq-list" group>
              {faq.map(([question, answer]) => (
                <motion.details key={question} variants={reveal}>
                  <summary>
                    {question}
                    <ChevronDown size={18} />
                  </summary>
                  <p>{answer}</p>
                </motion.details>
              ))}
            </Reveal>
          </section>

          <section className="final-cta" id="get-started">
            <Reveal>
              <h2>Get clear before you build.</h2>
              <p>Bring your next request. Leave with a brief you can hand off.</p>
              <div className="marketing-actions">
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => openAuthModal('signup')}
                >
                  Get started <ArrowRight size={17} />
                </button>
              </div>
            </Reveal>
          </section>
        </main>
        <TeamFooter variant="landing" />
      </div>
    </MotionConfig>
  );
}
