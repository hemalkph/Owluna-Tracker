import { Mail } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { usePersonal } from '@/lib/personal';
import { useColors } from '@/lib/theme';
import { Luna, type LunaPose } from './luna';
import { Pop, SoftPress } from './motion';

const reactions = ['winking', 'shy', 'kissing', 'hearts'] as const;

export function Owl({ pose, mail }: { pose: LunaPose; mail: boolean }) {
  const c = useColors();
  const { feedback } = usePersonal();
  const [taps, setTaps] = useState(0);
  const [reacting, setReacting] = useState(false);

  useEffect(() => {
    if (!taps) return;
    const timer = setTimeout(() => setReacting(false), 1800);
    return () => clearTimeout(timer);
  }, [taps]);

  return (
    <SoftPress
      role="button"
      accessibilityLabel={mail ? 'Give Luna a little love. You have an unread note.' : 'Give Luna a little love'}
      onPress={() => {
        feedback();
        setTaps((count) => count + 1);
        setReacting(true);
      }}
      style={{ alignSelf: 'center' }}
    >
      <Pop trigger={taps}>
        <Luna pose={reacting ? reactions[(taps - 1) % reactions.length] : pose} size={100} />
      </Pop>
      {mail && (
        <View
          style={[
            c.depth.action,
            { position: 'absolute', bottom: 8, right: 4, padding: 5, borderRadius: 14 },
          ]}
        >
          <Mail color={c.onPrimary} size={16} />
        </View>
      )}
    </SoftPress>
  );
}
