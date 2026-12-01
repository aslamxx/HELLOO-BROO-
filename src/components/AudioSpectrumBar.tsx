import React, { useEffect, useRef } from 'react';
import type { AudioSpectrumFrame } from '../types/eon';

interface AudioSpectrumBarProps {
  audioSpectrumRef: React.MutableRefObject<AudioSpectrumFrame>;
  active: boolean;
}

/**
 * Compact 16-bar live electric-cyan / ultraviolet / magenta FFT meter
 * reading directly from audioSpectrumRef inside rAF to avoid React re-render overhead.
 */
export const AudioSpectrumBar: React.FC<AudioSpectrumBarProps> = ({
  audioSpectrumRef,
  active,
}) => {
  const barRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    if (!active) {
      barRefs.current.forEach((el) => {
        if (el) el.style.transform = 'scaleY(0.14)';
      });
      return;
    }

    let rafId = 0;
    const render = () => {
      const bins = audioSpectrumRef.current.bins;
      for (let i = 0; i < 16; i++) {
        const el = barRefs.current[i];
        if (!el) continue;
        const val = Math.max(0.12, Math.min(1, (bins[i] || 0) * 1.45 + 0.12));
        el.style.transform = `scaleY(${val.toFixed(3)})`;
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [active, audioSpectrumRef]);

  return (
    <div
      className="flex h-6 items-end gap-[2.5px] px-1"
      aria-hidden="true"
    >
      {Array.from({ length: 16 }).map((_, idx) => {
        const color =
          idx < 6 ? '#A855F7' : idx < 11 ? '#D946EF' : '#E879F9';
        return (
          <div
            key={idx}
            ref={(el) => {
              barRefs.current[idx] = el;
            }}
            className="h-full w-[3px] origin-bottom rounded-full transition-opacity"
            style={{
              backgroundColor: color,
              transform: 'scaleY(0.14)',
              opacity: active ? 0.94 : 0.3,
            }}
          />
        );
      })}
    </div>
  );
};
