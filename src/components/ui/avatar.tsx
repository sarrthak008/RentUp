import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { radius } from '@/theme';

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

const palettes = ['#007AFF', '#34C759', '#FF9500', '#AF52DE', '#FF2D55', '#5AC8FA', '#FFCC00'];

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const index = name.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0) % palettes.length;
  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: `${palettes[index]}22`,
        },
      ]}>
      <AppText
        weight="semibold"
        style={{ color: palettes[index], fontSize: size * 0.36, letterSpacing: 0 }}>
        {initials(name) || '?'}
      </AppText>
    </View>
  );
}

export function IconAvatar({
  name,
  size = 40,
  tone,
}: {
  name: string;
  size?: number;
  tone?: string;
}) {
  const index = name.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0) % palettes.length;
  const color = tone ?? palettes[index];
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: radius.md, backgroundColor: `${color}1F` },
      ]}>
      <AppText weight="bold" style={{ color, fontSize: size * 0.4 }}>
        {initials(name) || '?'}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
