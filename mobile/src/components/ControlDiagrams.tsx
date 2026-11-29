import { Text, View } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { Acknowledgement, ControlState } from '../../../frontend/src/movement/controller';
import type { Status } from '../../../frontend/src/servo/controller';
import { useTheme } from '../theme';

export const directions = {FORWARD: 'Adelante', BACKWARD: 'Atrás', LEFT: 'Izquierda', RIGHT: 'Derecha', CENTER: 'Centro', STOP: 'Detenido'};

export function RobotSchematic({ ack, state }: {ack: Acknowledgement | null; state: ControlState}) {
  const { colors, styles } = useTheme();
  const confirmed = state !== 'ERROR' ? ack : null;
  const turn = confirmed?.steering;
  const rotation = turn === 'LEFT' ? -24 : turn === 'RIGHT' ? 24 : 0;
  const movement = confirmed?.simulated && confirmed.speed > 0 && state === 'ACTIVE';
  const direction = turn ? directions[turn] : 'Sin confirmar';
  const command = confirmed ? directions[confirmed.command] : 'Sin confirmar';

  return <View style={styles.softCard}>
    <View style={[styles.row, {justifyContent:'space-between'}]}>
      <Text style={styles.eyebrow}>VISTA SUPERIOR</Text>
      <Text style={styles.badge}>{confirmed ? confirmed.simulated ? 'Simulación confirmada' : 'Dispositivo real' : 'Modo sin confirmar'}</Text>
    </View>
    <Svg width="100%" height={176} viewBox="0 0 420 230" accessible accessibilityLabel={`Esquema del carro. Comando: ${command}. Dirección: ${direction}.`}>
      <Path d="M30 62H390M30 168H390M210 16V214" stroke={colors.line} strokeDasharray="3 5" />
      {movement && <Path d="M112 25v180M308 25v180" stroke={colors.accent} strokeWidth={3} strokeDasharray="5 7" />}
      <Path d="M130 66H290M130 166H290" stroke="#7a828b" strokeWidth={8} />
      {[115, 277].map(x => <G key={x}>
        <Rect x={x} y={141} width={28} height={48} rx={4} fill="#26292d" stroke="#7a828b" />
        <Rect x={x} y={42} width={28} height={48} rx={4} fill="#26292d" stroke="#7a828b" rotation={rotation} originX={x + 14} originY={66} />
      </G>)}
      <Path d="M158 34H262L276 66V188H144V66Z" fill="#32363b" stroke="#757d85" strokeWidth={2} />
      <Path d="M160 34H260L268 62H152Z" fill="#d63c36" />
      <Rect x={163} y={78} width={94} height={86} rx={3} fill="#222529" stroke="#5b6168" />
      <SvgText x={210} y={115} textAnchor="middle" fill="#f1f2f3" fontSize={12} fontWeight="bold">FLORASORT</SvgText>
      <SvgText x={210} y={135} textAnchor="middle" fill="#b7bdc5" fontSize={9}>PROTOTIPO</SvgText>
      <Path d="M203 22l7-8 7 8" fill="none" stroke={colors.muted} strokeWidth={2} />
    </Svg>
    <Text style={styles.label}>Comando confirmado · {command}</Text>
    <Text style={styles.body}>Dirección · {direction}   /   PWM comandado · {confirmed?.speed ?? '—'}</Text>
    <Text style={styles.small}>El esquema representa los comandos confirmados. La API no mide desplazamiento físico.</Text>
  </View>;
}

export function ServoSchematic({ status }: {status: Status | null}) {
  const { colors, styles } = useTheme();
  return <View style={styles.softCard}>
    <Svg width="100%" height={140} viewBox="0 0 260 155" accessible accessibilityLabel={status ? `Ángulo comandado: ${status.angle} grados` : 'Ángulo del servo sin confirmar'}>
      <Path d="M87.5 48.4a85 85 0 0 1 85 0" fill="none" stroke={colors.muted} strokeWidth={2} />
      <Path d="M87.5 48.4L130 122L172.5 48.4" fill="none" stroke={colors.muted} strokeDasharray="3 6" />
      {status && <G rotation={status.angle - 100} originX={130} originY={122}>
        <Path d="M130 122V43" stroke={colors.accent} strokeWidth={5} />
        <Rect x={112} y={33} width={36} height={20} rx={3} fill={colors.accent} />
      </G>}
      <Circle cx={130} cy={122} r={8} fill={colors.muted} />
      {[[56, 47, '70°'], [118, 25, '100°'], [183, 47, '130°']].map(([x, y, label]) => <SvgText key={label} x={x} y={y} fill={colors.text} fontSize={12}>{label}</SvgText>)}
    </Svg>
    <Text style={[styles.small, {textAlign: 'center'}]}>Orientación comandada · sin medición física</Text>
  </View>;
}
