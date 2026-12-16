// The web preview has no native .lottie player.
import { Luna, type LunaPose } from './luna';
import type { StickerName } from './sticker';

const poses = { heart: 'loving', roses: 'hearts', cranky: 'grumpy', crying: 'teary' } satisfies Record<StickerName, LunaPose>;

export function Sticker({ name, size = 160 }: { name: StickerName; size?: number }) {
  return <Luna pose={poses[name]} size={size} />;
}
