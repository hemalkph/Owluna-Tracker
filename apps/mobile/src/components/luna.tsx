import { Image } from 'expo-image';
import { useContext, type ReactNode } from 'react';

import { usePersonal } from '@/lib/personal';
import { ThemeContext } from '@/lib/preferences';

// Metro needs a static path for each bundled pose, including on offline launches.
const poses = {
  standing: require('../../assets/images/luna/standing.webp'),
  neutral: require('../../assets/images/luna/neutral.webp'),
  happy: require('../../assets/images/luna/happy.webp'),
  loving: require('../../assets/images/luna/loving.webp'),
  hearts: require('../../assets/images/luna/hearts.webp'),
  kissing: require('../../assets/images/luna/kissing.webp'),
  shy: require('../../assets/images/luna/shy.webp'),
  winking: require('../../assets/images/luna/winking.webp'),
  excited: require('../../assets/images/luna/excited.webp'),
  celebrating: require('../../assets/images/luna/celebrating.webp'),
  sleepy: require('../../assets/images/luna/sleepy.webp'),
  relieved: require('../../assets/images/luna/relieved.webp'),
  period: require('../../assets/images/luna/period.webp'),
  concerned: require('../../assets/images/luna/concerned.webp'),
  exhausted: require('../../assets/images/luna/exhausted.webp'),
  teary: require('../../assets/images/luna/teary.webp'),
  grumpy: require('../../assets/images/luna/grumpy.webp'),
  comfort: require('../../assets/images/luna/comfort.webp'),
};

export type LunaPose = keyof typeof poses;

export function Luna({ pose, size, fallback = null }: { pose: LunaPose; size: number; fallback?: ReactNode }) {
  const { prefs } = usePersonal();
  const { reduced } = useContext(ThemeContext);
  if (!prefs.companion) return fallback;
  return (
    <Image
      accessible={false}
      source={poses[pose]}
      contentFit="contain"
      transition={reduced ? 0 : 120}
      style={{ width: size, height: size }}
    />
  );
}
