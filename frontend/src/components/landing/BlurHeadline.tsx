import React from 'react';

interface BlurHeadlineProps {
  lines: string[];
  as?: 'h1' | 'h2';
  className?: string;
  baseDelayMs?: number;
  stepMs?: number;
}

export function BlurHeadline({
  lines,
  as = 'h2',
  className = '',
  baseDelayMs = 40,
  stepMs = 26,
}: BlurHeadlineProps) {
  const Tag = as;
  let charIndex = 0;

  return (
    <Tag className={className}>
      {lines.map((line, lineIdx) => (
        <React.Fragment key={lineIdx}>
          {line.split(' ').map((word, wordIdx, words) => (
            <React.Fragment key={`${lineIdx}-${wordIdx}`}>
              <span className="inline-block whitespace-nowrap">
                {Array.from(word).map((char, cIdx) => {
                  const delay = baseDelayMs + charIndex++ * stepMs;
                  return (
                    <span
                      key={cIdx}
                      className="br-ch"
                      style={{ transitionDelay: `${delay}ms` }}
                    >
                      {char}
                    </span>
                  );
                })}
              </span>
              {wordIdx < words.length - 1 ? ' ' : null}
            </React.Fragment>
          ))}
          {lineIdx < lines.length - 1 ? <br /> : null}
        </React.Fragment>
      ))}
    </Tag>
  );
}
