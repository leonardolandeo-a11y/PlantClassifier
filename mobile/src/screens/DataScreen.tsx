import { Text, View } from 'react-native';
import type { CapturePhase, SensorData } from '../../../frontend/src/types/sensor';
import { modelRange, sensorReadings } from '../../../frontend/src/utils/sensorPresentation';
import { getCropRecommendation } from '../../../frontend/src/components/recommendation/cropRecommendations';
import { recommendation } from '../../../frontend/src/components/recommendation/recommendationStatus';
import { ActionButton } from '../components/ActionButton';
import { Icon, photos, ReferencePhoto, StationHero } from '../components/StationVisuals';
import { useTheme } from '../theme';

const cropImages: Record<string, string> = {Frijol: 'frijol', Tomate: 'tomate', Sandía: 'sandia', Melón: 'melon', Lechuga: 'lechuga'};

export function DataScreen({ data, phase, error, connected, capture }: {
  data: SensorData | null; phase: CapturePhase; error: string; connected: boolean; capture: () => void;
}) {
  const { colors, styles } = useTheme();
  const readings = sensorReadings(data);
  const [title, description] = recommendation(data, phase);
  const crop = getCropRecommendation(data, phase);
  const captured = data?.capturedAt ? new Date(data.capturedAt).toLocaleString('es-PE') : 'Sin fecha disponible';
  const origin = data?.simulated === true ? 'Captura con valores simulados' : data?.simulated === false ? 'Captura de dispositivo · revisa el origen por sensor' : 'Origen de captura sin confirmar';
  const captureStatus = phase === 'capturing' ? 'Capturando nuevas lecturas…' : phase === 'loading' ? 'Cargando última captura…' : data ? `Última captura · ${captured}` : 'Sin capturas todavía';
  return <>
    <StationHero title="Del terreno a la decisión.">
      <Text style={[styles.body, {color: '#d4d8dc'}]}>{origin}</Text>
    </StationHero>
    <View style={[styles.card, styles.row, {borderLeftWidth: 4, borderLeftColor: colors.accent}]}>
      <View style={styles.grow}>
        <Text style={styles.eyebrow}>ADQUISICIÓN DE DATOS</Text>
        <Text accessibilityRole="header" style={styles.heading}>Captura del entorno</Text>
        <Text style={styles.body}>Lee los sensores y actualiza la recomendación de cultivo.</Text>
      </View>
      <ActionButton title={phase === 'capturing' ? 'Capturando…' : 'Capturar datos'} disabled={!connected || phase === 'capturing' || phase === 'loading'} onPress={capture} primary />
    </View>
    <Text accessibilityRole="header" style={styles.heading}>Lecturas del entorno</Text>
    <View style={styles.columns}>{readings.map(reading => {
      const { valid, outside, position } = modelRange(reading.number, reading.range);
      return <View key={reading.id} style={[styles.card, {flexGrow: 1, flexBasis: 145}]}>
        <View style={[styles.row, {justifyContent: 'space-between'}]}><Text style={[styles.label, {flex: 1}]}>{reading.title}</Text><Icon name={reading.icon} /></View>
        <Text style={[styles.reading, reading.value.length > 10 && {fontSize: 16}]}>{reading.value}{reading.unit ? ` ${reading.unit}` : ''}</Text>
        <View style={styles.track}>{valid && <View style={{position: 'absolute', top: -3, left: `${position}%`, width: 3, height: 12, backgroundColor: outside ? colors.warning : colors.accent}} />}</View>
        <Text style={styles.small}>Rango del modelo · {reading.range.join('–')} {reading.unit ?? '%'}</Text>
        <Text style={[styles.small, {color: outside ? colors.warning : colors.text}]}>{valid ? outside ? 'Fuera de rango' : 'En rango del modelo' : 'Lectura no disponible'}</Text>
        <Text style={styles.small}>{reading.source}</Text>
      </View>;
    })}</View>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : <Text accessibilityLiveRegion="polite" style={styles.body}>{captureStatus}</Text>}
    <View style={styles.columns}>
      <View style={[styles.card, styles.column]}>
        <Text style={styles.eyebrow}>ANÁLISIS DEL CULTIVO</Text>
        <Text accessibilityRole="header" style={styles.heading}>Recomendación inteligente</Text>
        {crop && <ReferencePhoto photo={photos[cropImages[crop.name]]} label={`Cultivo de ${crop.name.toLowerCase()}`} />}
        <Text accessibilityLiveRegion="polite" style={styles.label}>{title}</Text>
        <Text style={styles.body}>{description}</Text>
        {crop && <View style={styles.softCard}>
          <Text style={styles.label}>Cómo cultivar y cuidar</Text>
          <Text style={styles.body}>{crop.summary}</Text>
          {[['Riego', crop.watering], ['Iluminación', crop.light], ['Suelo', crop.soil], ['Cuidados principales', crop.care]].map(([label, tip]) => <View key={label}>
            <Text style={styles.label}>{label}</Text><Text style={styles.body}>{tip}</Text>
          </View>)}
          <Text style={styles.small}>Adapta los cuidados a la variedad, al clima y al suelo de tu zona.</Text>
        </View>}
        <Text style={styles.badge}>Modelo experimental · Random Forest</Text>
        <Text style={styles.small}>Entrenado con datos sintéticos. Orientación de laboratorio.</Text>
        <Text style={styles.small}>synthetic-five-crops-v2 · 4 variables · 5 cultivos</Text>
      </View>
      <View style={[styles.card, styles.column]}>
        <Text style={styles.eyebrow}>CONTEXTO DEL RESULTADO</Text>
        <Text accessibilityRole="header" style={styles.heading}>Variables de la captura</Text>
        {(phase === 'capturing' || phase === 'error') && <Text style={styles.body}>Última captura disponible. La nueva recomendación está pendiente.</Text>}
        {readings.map(reading => <View key={reading.id} style={styles.softCard}><Text style={styles.small}>{reading.title}</Text><Text style={styles.label}>{reading.value}{reading.unit ? ` ${reading.unit}` : ''}</Text></View>)}
        <Text style={styles.body}>{captured}</Text>
      </View>
    </View>
  </>;
}
