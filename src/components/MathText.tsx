import React from 'react';

interface MathTextProps {
  text: string;
  className?: string;
}

/**
 * Parses text and formats fractions (e.g. 1/3, 3/4, 5/12) as beautiful stacked fractions
 * matching the mathematical typesetting in the reference image.
 */
export const MathText: React.FC<MathTextProps> = ({ text, className = '' }) => {
  if (!text) return null;

  // Split by fraction patterns like 1/3, 3/4, 25/100, etc.
  const parts = text.split(/(\b\d+\/\d+\b)/g);

  return (
    <span className={className}>
      {parts.map((part, index) => {
        const fractionMatch = part.match(/^(\d+)\/(\d+)$/);
        if (fractionMatch) {
          const [, numerator, denominator] = fractionMatch;
          return (
            <span
              key={index}
              className="inline-flex flex-col text-center align-middle mx-1 text-[0.88em] leading-none select-none font-medium text-slate-100"
            >
              <span className="border-b-[1.5px] border-slate-300 pb-[1.5px] px-0.5">
                {numerator}
              </span>
              <span className="pt-[1.5px] px-0.5">
                {denominator}
              </span>
            </span>
          );
        }
        return <React.Fragment key={index}>{part}</React.Fragment>;
      })}
    </span>
  );
};
