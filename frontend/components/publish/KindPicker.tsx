'use client';

import type { FC } from 'react';
import { Calendar, Microphone, Pencil, VolumeUp } from '@primeicons/react';
import type { WorkType } from '@/lib/api';

export type PublishKind = WorkType | 'event';

const KINDS: { key: PublishKind; label: string; Icon: FC<{ size?: number | string }> }[] = [
  { key: 'music', label: 'Musique', Icon: VolumeUp },
  { key: 'slam', label: 'Slam', Icon: Microphone },
  { key: 'poem', label: 'Poème', Icon: Pencil },
  { key: 'event', label: 'Événement', Icon: Calendar },
];

// Hauteur de chaque pastille sur la courbe, en px (pastille de 64 px, voir .pub-kind-dot)
const OFFSETS = [14, 0, 20, 6];
const LINE =
  'M0,58 C16,56 32,46 50,46 C90,46 110,32 150,32 C190,32 210,52 250,52 C290,52 310,38 350,38 C370,38 384,34 400,28';

export default function KindPicker({
  value,
  onChange,
}: {
  value: PublishKind;
  onChange: (kind: PublishKind) => void;
}) {
  return (
    <fieldset>
      <legend className="font-display text-[1.6rem] font-semibold leading-tight tracking-tight md:text-[2.25rem]">
        Que veux-tu partager ?
      </legend>
      <div className="relative mt-6">
        <svg
          aria-hidden
          viewBox="0 0 400 84"
          preserveAspectRatio="none"
          className="pub-kind-line absolute inset-x-0 top-0 h-[84px] w-full"
        >
          <path d={LINE} vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="relative grid grid-cols-4">
          {KINDS.map(({ key, label, Icon }, i) => (
            <label key={key} className="pub-kind" style={{ paddingTop: OFFSETS[i] }}>
              <input
                type="radio"
                name="kind"
                value={key}
                checked={value === key}
                onChange={() => onChange(key)}
                className="sr-only"
              />
              <span className="pub-kind-dot" aria-hidden>
                <Icon size={24} />
              </span>
              <span className="pub-kind-label">{label}</span>
            </label>
          ))}
        </div>
      </div>
    </fieldset>
  );
}
