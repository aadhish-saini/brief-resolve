'use client';

import { useEffect, useRef, useState } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion';
import {
  ArrowDown,
  ArrowUpRight,
  Check,
  CircleHelp,
  FileCheck2,
  MessageSquareText,
  Send,
} from 'lucide-react';
import styles from './features-story.module.css';

const pinTop = 88;
const endGap = 16;
const chapters = [
  {
    name: 'Request',
    icon: MessageSquareText,
    title: 'Start with the request.',
    detail: 'Keep the client’s original message alongside the brief.',
    outputTitle: 'What BriefResolve looks for',
    output: [
      'Requirements stated in the request',
      'Details that need clarification',
      'Source text for each requirement',
    ],
    in: [0, 0],
    out: [0.2, 0.35],
    jump: 0.07,
  },
  {
    name: 'Clarify',
    icon: CircleHelp,
    title: 'Resolve one detail at a time.',
    detail: 'Review how Yes or No changes the work before answering.',
    outputTitle: 'What each question shows',
    output: [
      'The decision you need to make',
      'Why it matters to the project',
      'What changes with either answer',
    ],
    in: [0.2, 0.35],
    out: [0.49, 0.64],
    jump: 0.42,
  },
  {
    name: 'Brief',
    icon: FileCheck2,
    title: 'Review the project scope.',
    detail: 'Read the original evidence and check the saved decisions before sharing.',
    outputTitle: 'What goes into the brief',
    output: [
      'Confirmed requirements and source quotes',
      'Included and deferred scope',
      'Acceptance checks and details to verify',
    ],
    in: [0.49, 0.64],
    out: [0.76, 0.91],
    jump: 0.7,
  },
  {
    name: 'Handoff',
    icon: Send,
    title: 'Share the brief privately.',
    detail: 'Compare relevant skills and send the saved brief to the developer you choose.',
    outputTitle: 'What happens at handoff',
    output: [
      'Review matching skills',
      'Confirm who receives the brief',
      'Track their response from the project',
    ],
    in: [0.76, 0.91],
    out: [1, 1],
    jump: 0.97,
  },
];

function chapterAt(progress) {
  if (progress >= 0.835) return 3;
  if (progress >= 0.565) return 2;
  if (progress >= 0.275) return 1;
  return 0;
}

const fraction = (value, [start, end]) =>
  start === end ? 1 : Math.min(1, Math.max(0, (value - start) / (end - start)));

function Scene({ chapter, active, progress, scrollLinked }) {
  const opacity = useTransform(progress, (value) => {
    const entering = fraction(value, chapter.in);
    const leaving = chapter.out[0] === chapter.out[1] ? 0 : fraction(value, chapter.out);
    return entering * (1 - leaving);
  });
  const offset = useTransform(progress, (value) => {
    const entering = fraction(value, chapter.in);
    const leaving = chapter.out[0] === chapter.out[1] ? 0 : fraction(value, chapter.out);
    return 36 * (1 - entering) - 30 * leaving;
  });

  if (!scrollLinked && !active) return null;

  return (
    <motion.article
      className={styles.scene}
      style={scrollLinked ? { opacity, x: offset } : undefined}
      inert={!active || undefined}
      aria-hidden={!active || undefined}
    >
      <div className={styles.sceneCopy}>
        <span className={styles.sceneIcon}>
          <chapter.icon size={22} />
        </span>
        <h3>{chapter.title}</h3>
        <p>{chapter.detail}</p>
      </div>
      <div className={styles.preview}>
        <h4>{chapter.outputTitle}</h4>
        <ul className={styles.briefItems}>
          {chapter.output.map((item) => (
            <li key={item}>
              <Check size={16} aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </motion.article>
  );
}

export default function FeaturesStory() {
  const track = useRef(null);
  const [active, setActive] = useState(0);
  const [shortViewport, setShortViewport] = useState(false);
  const reduced = useReducedMotion();
  const scrollLinked = !reduced && !shortViewport;
  const { scrollYProgress } = useScroll({
    target: track,
    offset: ['start ' + pinTop + 'px', 'end end'],
  });
  const chapter = useTransform(scrollYProgress, chapterAt);
  const inset = useTransform(scrollYProgress, [0, 0.35], [8, 0]);
  const aperture = useMotionTemplate`inset(0 ${inset}% round 24px)`;
  const scale = useTransform(scrollYProgress, [0, 0.35], [0.89, 1]);

  useEffect(() => {
    const media = window.matchMedia('(max-height: 525px)');
    const update = () => setShortViewport(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (scrollLinked) setActive(chapter.get());
  }, [scrollLinked, chapter]);

  useMotionValueEvent(chapter, 'change', (value) => {
    if (scrollLinked) setActive(value);
  });

  function showChapter(index) {
    if (!scrollLinked || !track.current) {
      setActive(index);
      return;
    }
    const bounds = track.current.getBoundingClientRect();
    const start = window.scrollY + bounds.top - pinTop;
    const distance = bounds.height - window.innerHeight + pinTop;
    window.scrollTo({ top: start + distance * chapters[index].jump, behavior: 'smooth' });
  }

  return (
    <section id="features" className={styles.section} aria-labelledby="features-heading">
      <header className={styles.intro}>
        <h2 id="features-heading">From request to handoff.</h2>
        <p>See what each step adds to your brief.</p>
      </header>
      <div
        ref={track}
        className={scrollLinked ? styles.track : styles.staticTrack}
        style={{ '--story-pin-top': pinTop + 'px', '--story-end-gap': endGap + 'px' }}
      >
        <div className={styles.pin}>
          <div className={styles.card}>
            <motion.div
              className={styles.backdrop}
              style={scrollLinked ? { clipPath: aperture } : undefined}
              aria-hidden="true"
            />
            <motion.div
              className={styles.stage}
              style={scrollLinked ? { scale } : undefined}
            >
              <header className={styles.chrome}>
                <span>
                  <FileCheck2 size={17} />
                  Project workflow
                </span>
                {scrollLinked && (
                  <span className={styles.scrollHint}>
                    Scroll to explore <ArrowDown size={14} />
                  </span>
                )}
              </header>
              <div className={styles.scenes}>
                {chapters.map((chapter, index) => (
                  <Scene
                    key={chapter.name}
                    chapter={chapter}
                    active={active === index}
                    progress={scrollYProgress}
                    scrollLinked={scrollLinked}
                  />
                ))}
              </div>
              <div className={styles.controls}>
                <nav className={styles.chapters} aria-label="Project workflow chapters">
                  {chapters.map((chapter, index) => (
                    <button
                      type="button"
                      key={chapter.name}
                      aria-current={index === active ? 'step' : undefined}
                      onClick={() => showChapter(index)}
                    >
                      <chapter.icon size={15} />
                      <span>{chapter.name}</span>
                      {index === active && (
                        <ArrowUpRight
                          className={styles.chapterArrow}
                          size={13}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  ))}
                </nav>
                {scrollLinked && (
                  <div className={styles.progress} aria-hidden="true">
                    <motion.i style={{ scaleX: scrollYProgress }} />
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
