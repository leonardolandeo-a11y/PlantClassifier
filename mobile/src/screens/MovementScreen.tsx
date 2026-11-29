import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Pressable, ScrollView, Text, View, Vibration, useWindowDimensions } from 'react-native';
import { ActionButton } from '../components/ActionButton';
import { HoldButton } from '../components/HoldButton';
import { RobotSchematic, ServoSchematic } from '../components/ControlDiagrams';
import { StationHero } from '../components/StationVisuals';
import { useTheme } from '../theme';
import type { SensorClient } from '../api/client';
import { defaultMovementSpeed, KeyboardState, MovementControl, type Acknowledgement, type ControlState } from '../../../frontend/src/movement/controller';
import { movementError, movementStateLabels } from '../../../frontend/src/movement/presentation';
import { createServoControl, type Status } from '../../../frontend/src/servo/controller';

const speeds = [90, 120, defaultMovementSpeed];
const servoStates: Record<string, string> = {holding: 'Detenido', increasing: 'Girando +', decreasing: 'Girando −', centering: 'Centrando', fault: 'Error del servo'};

export function MovementScreen({client, scrollEpoch = 0, connectionNotice}: {client: SensorClient | null; scrollEpoch?: number; connectionNotice?: ReactNode}) {
  const { colors, styles } = useTheme();
  const {width, height} = useWindowDimensions();
  const landscape = width > height;
  const [servoEpoch, setServoEpoch] = useState(0);
  const [touchEpoch, setTouchEpoch] = useState(0);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const focused = useRef(AppState.currentState === 'active');
  const enabled = !!client && foreground;
  const [report, setReport] = useState<{client: SensorClient; ack: Acknowledgement | null; state: ControlState; message: string} | null>(null);
  const [servoReport, setServoReport] = useState<{client: SensorClient; status: Status | null; error?: string} | null>(null);
  const [speed, setSpeed] = useState(defaultMovementSpeed);
  const speedRef = useRef(defaultMovementSpeed);
  const controls = useRef<{press: (key:string) => void; release: (key:string) => void; stop: () => void; servo: ReturnType<typeof createServoControl>} | null>(null);

  useEffect(() => {controls.current?.stop(); setTouchEpoch(value => value + 1);}, [width, height, scrollEpoch, client]);
  useEffect(() => {
    if (!foreground || !client) return;
    let alive = true;
    const keys = new KeyboardState();
    const cancelTouches = () => {controls.current?.stop(); setTouchEpoch(value => value + 1);};
    const movement = new MovementControl({
      acquire: async () => {
        const session = await client.request<{sessionId:string; protocolVersion?:number}>('/movement/session', {mutation:true});
        if (!session) throw new Error('Sin sesión de control.');
        return session;
      },
      send: async body => {
        const ack = await client.request<Acknowledgement>('/movement', {mutation:true,body});
        if (!ack) throw new Error('Sin confirmación.');
        return ack;
      },
    }, message => {
      if (!alive) return;
      const ack = movement.acknowledgement;
      const state = ack?.command === 'STOP' && movement.state !== 'ERROR' ? 'IDLE' : movement.state;
      setReport({client, ack, state, message});
    }, () => {if (alive) cancelTouches();});
    const servo = createServoControl(client.request.bind(client), status => {
      if (alive) setServoReport({client, status});
    }, (message, source) => {
      if (!alive) return;
      setServoReport({client, status: null, error: message});
      if (source === 'control') cancelTouches();
    });
    const sendIntent = () => {
      const next = keys.intent();
      movement.set(next.command, next.steering, speedRef.current);
    };
    controls.current = {
      press: key => {if (focused.current && AppState.currentState === 'active') {keys.press(key); sendIntent();}},
      release: key => {if (keys.pressedKeys.has(key)) {keys.release(key); sendIntent();}},
      stop: () => {keys.clear(); movement.stop(); servo.stop();},
      servo,
    };
    return () => {alive = false; controls.current = null; movement.dispose(); servo.dispose();};
  }, [foreground, client]);

  useEffect(() => {
    const update = (active: boolean) => {
      focused.current = active;
      if (!active) {
        controls.current?.stop();
        setTouchEpoch(value => value + 1);
        setReport(null);
        setServoReport(null);
      }
      setForeground(active);
    };
    const subscription = AppState.addEventListener('change', state => update(state === 'active'));
    const blur = AppState.addEventListener('blur', () => update(false));
    const focus = AppState.addEventListener('focus', () => update(AppState.currentState === 'active'));
    return () => {subscription.remove(); blur.remove(); focus.remove();};
  }, []);

  function emergencyStop() {
    controls.current?.stop();
    setTouchEpoch(value => value + 1);
    Vibration.vibrate(35);
    if (client) setServoReport({client, status: null});
  }
  function holdServo() {controls.current?.servo.stop(); setServoEpoch(value => value + 1); Vibration.vibrate(20);}
  function selectSpeed(value: number) {
    if (value === speedRef.current) return;
    // A change never accelerates a held command. Require a fresh touch at the new setting.
    controls.current?.stop();
    setTouchEpoch(epoch => epoch + 1);
    speedRef.current = value;
    setSpeed(value);
  }

  const direction = (key: string, label: string, symbol: string) => <HoldButton key={`${touchEpoch}-${key}`} {...{label, symbol}} disabled={!enabled} press={() => controls.current?.press(key)} release={() => controls.current?.release(key)} cancel={emergencyStop} />;
  const current = enabled && report?.client === client ? report : null;
  const servo = enabled && servoReport?.client === client ? servoReport : null;
  const state = current?.state ?? 'IDLE';
  const error = movementError(state, current?.message);
  const status = !enabled ? 'Sin conexión' : movementStateLabels[state];
  const cancelOnDetailsScroll = () => {controls.current?.stop(); setTouchEpoch(value => value + 1);};
  const details = (children: ReactNode) =>
    <ScrollView style={{flex:1}} contentContainerStyle={{gap:8}} onScrollBeginDrag={cancelOnDetailsScroll}>{children}</ScrollView>;
  const column = landscape ? {flex: 1, minWidth:0, padding:8, gap:6} : undefined;
  const photo = <StationHero title="Consola del prototipo">{null}</StationHero>;
  const driveDetails = <>
    {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    {connectionNotice}
    <RobotSchematic ack={current?.ack ?? null} state={state} />
    <Text style={styles.small}>Combina avance o retroceso con dirección. Al soltar, desplazar la pantalla o perder el foco se cancela el control. STOP detiene carro y servo.</Text>
  </>;
  const servoDetails = <>
    {servo?.error && <Text accessibilityRole="alert" style={styles.error}>{servo.error}</Text>}
    <ServoSchematic status={servo?.status ?? null} />
  </>;

  return <View style={landscape ? {flex:1, flexDirection:'row', gap:8, padding:8} : {gap:12}}>
    <View style={[styles.card, column, landscape && {flex:1.25}]}>
      <View style={[styles.row, {flexWrap:'nowrap', justifyContent:'space-between'}]}>
        <Text accessibilityRole="header" style={[styles.heading, {flex:1}, landscape && {fontSize:16}]}>Control del carro</Text>
        <View style={[styles.softCard, {width:122, height:30, padding:0, alignItems:'center', justifyContent:'center'}]}>
          <Text accessibilityLiveRegion="polite" numberOfLines={1} style={[styles.small, {fontWeight:'700', color: !enabled || state === 'ERROR' ? colors.danger : state === 'ACTIVE' ? colors.good : state === 'IDLE' ? colors.text : colors.warning}]}>{status}</Text>
        </View>
      </View>
      <View style={{gap:6, alignItems:'center', flexDirection:landscape ? 'row' : 'column', justifyContent:'center'}}>
        <View style={{gap:5, width:landscape ? undefined : '100%', flex:landscape ? 1 : undefined, maxWidth:330}}>
          <View style={[styles.row, {gap:5, flexWrap:'nowrap'}]}><View style={{flex:1}} />{direction('w','↑ Adelante','↑')}<View style={{flex:1}} /></View>
          <View style={[styles.row, {gap:5, flexWrap:'nowrap'}]}>{direction('a','← Izquierda','←')}<ActionButton title="■ STOP" danger onPress={emergencyStop} style={{flex:1, minWidth:54, paddingHorizontal:2}} />{direction('d','→ Derecha','→')}</View>
          <View style={[styles.row, {gap:5, flexWrap:'nowrap'}]}><View style={{flex:1}} />{direction('s','↓ Atrás','↓')}<View style={{flex:1}} /></View>
        </View>
        <View style={landscape ? {width:48, gap:4} : [styles.row, {alignSelf:'stretch'}]}>
          <Text style={[styles.small, landscape && {textAlign:'center'}]}>PWM</Text>
          {speeds.map(value => <Pressable key={value} accessibilityRole="button" accessibilityLabel={`PWM ${value}`} accessibilityState={{selected:value === speed}}
            onPress={() => selectSpeed(value)} style={[styles.button, landscape ? {paddingHorizontal:0, paddingVertical:3} : {flex:1}, value === speed && {borderColor:colors.accent, backgroundColor:colors.soft}]}>
            <Text style={styles.buttonText}>{value}</Text>
          </Pressable>)}
        </View>
      </View>
      {landscape && details(<>{driveDetails}{photo}</>)}
    </View>
    <View style={[styles.card, column]}>
      <Text accessibilityRole="header" style={[styles.heading, landscape && {fontSize:16}]}>Servo de sensores</Text>
      <View style={[styles.row, {gap:6, flexWrap:'nowrap'}]}>{(['DECREASE','INCREASE'] as const).map((command, i) => <HoldButton key={`${touchEpoch}-${servoEpoch}-${command}`} label={i ? '↻ Girar +' : '↺ Girar −'} symbol={i ? '↻ +' : '↺ −'} disabled={!enabled} press={() => focused.current && controls.current?.servo.press(command,command)} release={() => controls.current?.servo.release(command)} cancel={emergencyStop} />)}</View>
      <View style={[styles.row, {gap:6, flexWrap:'nowrap'}]}>
        <ActionButton title="HOLD · Detener" danger onPress={holdServo} style={{flex:1, paddingHorizontal:4}} />
        <ActionButton title="Centrar" disabled={!enabled} onPress={() => focused.current && controls.current?.servo.start('CENTER')} style={{flex:1, paddingHorizontal:4}} />
      </View>
      <Text accessibilityLiveRegion="polite" numberOfLines={1} style={[styles.label, {height:24}]}>{servo?.status ? `${servo.status.angle}° · ${servoStates[servo.status.state] ?? servo.status.state}` : 'Sin confirmar'}</Text>
      {landscape && details(servoDetails)}
    </View>
    {!landscape && <><View style={styles.card}>{driveDetails}{servoDetails}</View>{photo}</>}
  </View>;
}
