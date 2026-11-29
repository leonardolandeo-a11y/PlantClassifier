import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { AppState, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import type { CapturePhase } from '../frontend/src/types/sensor';
import { SensorClient, ServerResponseError, type SensorData } from './src/api/client';
import { connectStation } from './src/api/discovery';
import { ActionButton } from './src/components/ActionButton';
import { Icon } from './src/components/StationVisuals';
import { DataScreen } from './src/screens/DataScreen';
import { FloraSortScreen } from './src/screens/FloraSortScreen';
import { MovementScreen } from './src/screens/MovementScreen';
import { ThemeContext, themes, useTheme } from './src/theme';

const tabs = [
  {label: 'Datos', icon: 'sensors', heading: 'Panel de campo'},
  {label: 'Movimiento', icon: 'movement', heading: 'Control de movimiento'},
  {label: 'FloraSort AI', icon: 'leaf', heading: 'FloraSort AI'},
] as const;
const themeKey = 'florasort-theme';

export default function App() {
  const [theme, setTheme] = useState<keyof typeof themes>('light');
  const stored = useRef<Promise<unknown>>(Promise.resolve());
  const preferenceEdited = useRef(false);
  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(themeKey).then(value => {
      if (active && !preferenceEdited.current && (value === 'dark' || value === 'light')) setTheme(value);
    }).catch(() => {});
    return () => {active = false;};
  }, []);

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    preferenceEdited.current = true;
    setTheme(next);
    stored.current = stored.current.then(() => AsyncStorage.setItem(themeKey, next)).catch(() => {});
  }

  return <SafeAreaProvider>
    <ThemeContext.Provider value={themes[theme]}><Station toggleTheme={toggleTheme} /></ThemeContext.Provider>
  </SafeAreaProvider>;
}

function Station({toggleTheme}: {toggleTheme: () => void}) {
  const {colors, styles, isDark} = useTheme();
  const {width, height} = useWindowDimensions();
  const compact = width < 370;
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [scrollEpoch, setScrollEpoch] = useState(0);
  const [tab, setTab] = useState<(typeof tabs)[number]>(tabs[0]);
  const movementLandscape = tab.label === 'Movimiento' && width > height;
  const [cropName, setCropName] = useState('');
  const [origin, setOrigin] = useState('');
  const [client, setClient] = useState<SensorClient | null>(null);
  const [data, setData] = useState<SensorData | null>(null);
  const [phase, setPhase] = useState<CapturePhase>('loading');
  const [error, setError] = useState('');
  const pending = useRef<AbortController | null>(null);
  const capturePending = useRef(false);
  const configured = useRef(process.env.EXPO_PUBLIC_API_URL);
  const mounted = useRef(false);
  const foreground = useRef(AppState.currentState === 'active');
  const cancel = useCallback(() => {pending.current?.abort(); pending.current = null;}, []);
  const connect = useCallback(async () => {
    cancel(); setClient(null); setError(''); setPhase('loading');
    const abort = new AbortController();
    pending.current = abort;
    try {
      const result = await connectStation(configured.current, abort.signal);
      if (!mounted.current || abort.signal.aborted) return;
      setClient(result.client); setOrigin(result.origin); setData(result.data); setPhase('ready');
    } catch (cause) {
      if (mounted.current && !abort.signal.aborted) {
        setError(cause instanceof Error ? cause.message : 'No se pudo conectar.');
        setPhase('error');
      }
    } finally {
      if (pending.current === abort) pending.current = null;
    }
  }, [cancel]);

  useEffect(() => {
    mounted.current = true;
    void connect();
    const update = (active: boolean) => {
      const wasActive = foreground.current;
      foreground.current = active;
      if (!active) {cancel(); setClient(null); setPhase('idle');}
      else if (!wasActive && !pending.current) void connect();
    };
    const subscription = AppState.addEventListener('change', state => update(state === 'active'));
    const blur = AppState.addEventListener('blur', () => update(false));
    const focus = AppState.addEventListener('focus', () => update(AppState.currentState === 'active'));
    return () => {mounted.current = false; cancel(); subscription.remove(); blur.remove(); focus.remove();};
  }, [cancel, connect]);

  // Keep the authenticated client while healthy. A later measurement made on the web also invalidates analysis.
  useEffect(() => {
    const timer = setInterval(async () => {
      if (!foreground.current || pending.current || capturePending.current) return;
      if (!client) {void connect(); return;}
      const abort = new AbortController();
      pending.current = abort;
      try {
        const {data: latest} = await connectStation(configured.current, abort.signal);
        if (mounted.current && !abort.signal.aborted && latest) {
          setData(previous => !previous || latest.id > previous.id ? latest : previous);
        }
      } catch (cause) {
        if (mounted.current && !abort.signal.aborted) {
          setClient(null); setPhase('error');
          setError(cause instanceof Error ? cause.message : 'Estación sin respuesta.');
        }
      } finally {
        if (pending.current === abort) pending.current = null;
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [client, connect]);

  async function capture() {
    if (!client || capturePending.current || !foreground.current) return;
    cancel();
    capturePending.current = true;
    const abort = new AbortController();
    pending.current = abort; setPhase('capturing'); setError('');
    try {
      const next = await client.capture(abort.signal);
      if (!mounted.current || abort.signal.aborted) return;
      if (!next) throw new Error('La captura no devolvió datos.');
      setData(next); setPhase('ready');
    } catch (cause) {
      if (mounted.current && !abort.signal.aborted) {
        if (!(cause instanceof ServerResponseError)) setClient(null);
        setPhase('error');
        setError(cause instanceof Error ? cause.message : 'Captura sin confirmar.');
      }
    } finally {
      capturePending.current = false;
      if (pending.current === abort) pending.current = null;
    }
  }

  function navigate(next: typeof tab) {
    if (next === tab) return;
    scroll.current?.scrollTo({y: 0, animated: false});
    setTab(next);
  }

  const connecting = phase === 'loading';
  const connectionNotice = !client && <View style={[styles.card, styles.row]}>
        <View style={styles.grow}>
          <Text style={styles.label}>{connecting ? 'Conectando con la estación' : 'Sin conexión con la estación'}</Text>
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : <Text style={styles.small}>{configured.current || 'EXPO_PUBLIC_API_URL sin configurar'}</Text>}
        </View>
        <ActionButton title="Reintentar conexión" disabled={connecting} onPress={() => void connect()} />
      </View>;
  return <SafeAreaView style={styles.screen}><StatusBar style={isDark ? 'light' : 'dark'} hidden={movementLandscape} />
    <View style={{borderBottomWidth: 1, borderColor: colors.line, backgroundColor: colors.surface}}>
      <View style={{width: '100%', maxWidth: 1120, alignSelf:'center', paddingHorizontal:14, paddingVertical:movementLandscape ? 4 : 8, gap:8, flexDirection:movementLandscape ? 'row' : 'column', alignItems:movementLandscape ? 'center' : 'stretch'}}>
        <View style={[styles.row, {flexWrap:'nowrap'}, movementLandscape && {flex:1}]}>
          {!movementLandscape && <View style={{width:42, height:42, borderRadius:5, backgroundColor:'#202327', alignItems:'center', justifyContent:'center'}}><Icon name="robot" color="#ff928b" /></View>}
          <View style={{flex:1}}>
            <Text style={[styles.heading, {fontSize:18}]}>FloraSort</Text>
            <Text numberOfLines={1} accessibilityLiveRegion="polite" style={[styles.small, {color:client ? colors.good : colors.muted}]}>
              {connecting ? '◌ Conectando…' : client ? `● Conectado · ${origin}` : '○ Sin conexión'}
            </Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={isDark ? 'Activar modo claro' : 'Activar modo oscuro'}
            onPress={() => {setScrollEpoch(value => value + 1); toggleTheme();}} style={[styles.button, {minWidth:46}]}>
            <Icon name={isDark ? 'sun' : 'moon'} color={colors.text} size={20} />
          </Pressable>
        </View>
        <View accessibilityRole="tablist" style={[styles.row, {flexWrap: 'nowrap', gap: 5}, movementLandscape && {flex:2}]}>
          {tabs.map(item => <Pressable key={item.label} accessibilityRole="tab" accessibilityLabel={item.label}
            accessibilityState={{selected: tab === item}} onPress={() => navigate(item)}
            style={[styles.button, {flex:1, paddingHorizontal:4, flexDirection:'row', gap:5}, tab === item && {backgroundColor:colors.soft, borderColor:colors.accent}]}>
            {!compact && !movementLandscape && <Icon name={item.icon} size={17} color={tab === item ? colors.accent : colors.muted} />}
            <Text style={styles.buttonText}>{item.label}</Text>
          </Pressable>)}
        </View>
      </View>
    </View>
    {movementLandscape ? <MovementScreen client={client} scrollEpoch={scrollEpoch} connectionNotice={connectionNotice} /> : <ScrollView ref={scroll} onScrollBeginDrag={() => setScrollEpoch(value => value + 1)} contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <Text accessibilityRole="header" style={styles.title}>{tab.heading}</Text>
      {tab.label !== 'Movimiento' && connectionNotice}
      {tab.label === 'Datos' && <DataScreen data={data} phase={phase} error={client ? error : ''} connected={!!client} capture={() => void capture()} />}
      {tab.label === 'Movimiento' && <MovementScreen client={client} scrollEpoch={scrollEpoch} connectionNotice={connectionNotice} />}
      {tab.label === 'FloraSort AI' && <FloraSortScreen {...{data, client, phase}} capture={() => void capture()}
        captureError={client ? error : ''} name={cropName} setName={setCropName} />}
    </ScrollView>}
  </SafeAreaView>;
}
