import { createContext, useContext } from 'react';
import { StyleSheet } from 'react-native';

const light = {
  background: '#f1f2f3', surface: '#ffffff', text: '#1c1e21', muted: '#5b6068', line: '#dadddf',
  soft: '#f5f6f7', accent: '#d63c36', danger: '#bd1726', warning: '#855900', good: '#28634b',
};
const dark: typeof light = {
  background: '#17191c', surface: '#222529', text: '#f1f2f3', muted: '#b7bdc5', line: '#41464d',
  soft: '#2c3035', accent: '#f07870', danger: '#ff6673', warning: '#e6bd69', good: '#8acbb0',
};

function createTheme(isDark: boolean) {
  const colors = isDark ? dark : light;
  const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { width: '100%', maxWidth: 1120, alignSelf: 'center', padding: 14, paddingBottom: 28, gap: 14 },
    columns: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 12 },
    column: { flexGrow: 1, flexShrink: 1, flexBasis: 300, minWidth: 0, gap: 12 },
    grow: { flexGrow: 1, flexShrink: 1, flexBasis: 180, gap: 8 },
    danger: { backgroundColor: '#bd1726', borderColor: '#bd1726' },
    title: { fontSize: 30, fontWeight: '800', color: colors.text },
    heading: { fontSize: 21, fontWeight: '700', color: colors.text },
    label: { fontSize: 15, fontWeight: '700', color: colors.text },
    body: { fontSize: 14, lineHeight: 21, color: colors.muted },
    small: { fontSize: 12, lineHeight: 17, color: colors.muted },
    eyebrow: { fontSize: 11, letterSpacing: 1.5, lineHeight: 16, color: colors.accent, fontWeight: '800' },
    card: { backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderRadius: 8, padding: 14, gap: 9 },
    softCard: { backgroundColor: colors.soft, borderColor: colors.line, borderWidth: 1, borderRadius: 6, padding: 10, gap: 5 },
    row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' },
    button: { backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 5, alignItems: 'center', justifyContent: 'center', minHeight: 48 },
    buttonText: { color: colors.text, fontSize: 14, fontWeight: '700', textAlign: 'center' },
    disabled: { opacity: 0.5 },
    error: { color: colors.danger, lineHeight: 21 },
    input: { flexGrow: 1, flexBasis: 215, backgroundColor: colors.soft, borderColor: colors.line, borderWidth: 1, color: colors.text, borderRadius: 5, padding: 12, minHeight: 48, fontSize: 16 },
    track: { height: 6, borderRadius: 3, backgroundColor: colors.line },
    badge: { color: colors.text, backgroundColor: colors.soft, borderColor: colors.line, borderWidth: 1, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 4, alignSelf: 'flex-start', fontSize: 12, fontWeight: '700' },
    reading: { fontSize: 26, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
    hero: { backgroundColor: '#202327', borderColor: '#41464d', borderWidth: 1, borderRadius: 8, padding: 14, gap: 12 },
  });
  return { colors, styles, isDark };
}

export const themes = { light: createTheme(false), dark: createTheme(true) };
export const ThemeContext = createContext(themes.light);
export const useTheme = () => useContext(ThemeContext);
