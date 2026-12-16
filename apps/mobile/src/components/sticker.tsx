import LottieView from 'lottie-react-native';
import { useContext } from 'react';
import { View } from 'react-native';

import cranky from '../../assets/stickers/cranky-owl.lottie';
import crying from '../../assets/stickers/crying-owl.lottie';
import heart from '../../assets/stickers/heart-owl.lottie';
import roses from '../../assets/stickers/roses-owl.lottie';
import { ThemeContext } from '@/lib/preferences';

const stickers = { heart, roses, cranky, crying };

export type StickerName = keyof typeof stickers;

/** A short owl sticker that plays once. With reduced motion it shows its last frame, still. */
export function Sticker({ name, size = 160 }: { name: StickerName; size?: number }) {
  const { reduced } = useContext(ThemeContext);
  return (
    <View
      style={{ width: size, height: size }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <LottieView
        source={stickers[name]}
        autoPlay={!reduced}
        progress={reduced ? 1 : undefined}
        loop={false}
        resizeMode="contain"
        style={{ width: size, height: size }}
      />
    </View>
  );
}
