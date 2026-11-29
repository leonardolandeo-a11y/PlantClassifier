import { Pressable, Text, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../theme';

export function ActionButton({ title, onPress, disabled = false, danger = false, primary = false, style }: {
  title: string; onPress?: () => void; disabled?: boolean; danger?: boolean; primary?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { styles } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
    onPressIn={danger ? onPress : undefined} onPress={onPress}
    style={({ pressed }) => [styles.button, primary && {backgroundColor: '#bd302b', borderColor: '#bd302b'}, danger && styles.danger, (disabled || pressed) && styles.disabled, style]}>
    <Text style={[styles.buttonText, (primary || danger) && {color: '#ffffff'}]}>{title}</Text>
  </Pressable>;
}
