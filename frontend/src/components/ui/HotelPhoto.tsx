'use client';

import { useState } from 'react';
import { photoUrl } from '@/lib/hotelFormat';

// The hotel's own photo, or a drawing when it has none or the file cannot be loaded.
// `name` picks one of the drawings, so a hotel always keeps the same one.
export function HotelPhoto({ name, photo, alt = '' }: { name: string; photo?: string; alt?: string }) {
  const [failed, setFailed] = useState(false);
  if (!photo || failed) return <Placeholder name={name} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={photoUrl(photo)} alt={alt} className="h-full w-full object-cover" onError={() => setFailed(true)} />
  );
}

const SCENES = [
  // City
  {
    sun: [78, 84],
    back: 'M0 208v-60h34v-26h40v40h28V96h52v50h26v-30h44v44h32v48z',
    front: 'M0 208v-30h52v-22h38v30h30v-52h34v44h40v-20h30v28h32v22z',
  },
  // Mountains
  { sun: [150, 78], back: 'M0 208v-50l60-58 46 42 50-60 100 84v42z', front: 'M0 208v-24l80-44 60 36 56-30 60 34v28z' },
  // Sea
  { sun: [128, 112], back: 'M0 208v-76h256v76z', front: 'M0 208v-40q32-18 64 0t64 0 64 0 64 0v40z' },
];

function Placeholder({ name }: { name: string }) {
  const hash = [...name].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 997, 0);
  const { sun, back, front } = SCENES[hash % SCENES.length];
  return (
    <svg viewBox="0 0 256 208" preserveAspectRatio="xMidYMax slice" className="h-full w-full bg-primary-100" aria-hidden>
      <circle cx={sun[0]} cy={sun[1]} r="30" className="fill-accent-400" />
      <path d={back} className="fill-primary-300" />
      <path d={front} className="fill-primary-500" />
    </svg>
  );
}
