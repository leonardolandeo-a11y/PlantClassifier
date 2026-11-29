import { ActivityIndicator, Keyboard, Text, TextInput, View } from 'react-native';
import type { CapturePhase, SensorData } from '../../../frontend/src/types/sensor';
import type { CropAnalysis, CropVariable } from '../../../frontend/src/types/crops';
import { useCropAnalysis } from '../../../frontend/src/hooks/useCropAnalysis';
import { createCropsApi } from '../../../frontend/src/api/cropRequest';
import { compatibility, cropPhotos, cropRangeAxis, date, labels, number, qualities, sources, states, cropResultDisplay, calibrationLabels } from '../../../frontend/src/utils/cropPresentation';
import type { SensorClient } from '../api/client';
import { ActionButton } from '../components/ActionButton';
import { Icon, photos, ReferencePhoto } from '../components/StationVisuals';
import { useTheme } from '../theme';

type Measurement = CropAnalysis['measurement'];

function MeasurementCard({ data }: {data: Measurement}) {
  const { styles } = useTheme();
  const readings = [
    ['ph', data.ph, 'pH', data.phSource],
    ['temperature', data.temperature, '°C', data.temperatureSource],
    ['humidity', data.humidity, '% HR', data.humiditySource],
    ['soilMoisture', data.soilMoisture, '% relativo', data.soilMoistureSource],
  ] as const;
  return <View style={styles.card}>
    <Text style={styles.heading}>Medición #{data.id}</Text>
    <Text style={styles.body}>{date(data.capturedAt)}</Text>
    <Text style={styles.badge}>{data.simulated === true ? 'Incluye simulación' : data.simulated === false ? 'Origen por sensor' : 'Procedencia sin confirmar'}</Text>
    <View style={styles.columns}>{readings.map(([key, value, unit, source]) => <View key={key} style={[styles.softCard, {flexGrow: 1, flexBasis: 145}]}>
      <Text style={styles.label}>{labels[key]}</Text>
      <Text style={styles.reading}>{number(value)} {unit}</Text>
      <Text style={styles.small}>{value == null ? 'Sin lectura' : sources[source ?? ''] ?? 'Origen no registrado'}</Text>
      {key === 'soilMoisture' && <Text style={styles.small}>Calibración · {calibrationLabels[data.soilStatus ?? ''] ?? 'Sin confirmar'}</Text>}
    </View>)}</View>
  </View>;
}

function RangeBar({ variable }: {variable: CropVariable}) {
  const { colors, styles } = useTheme();
  const axis = cropRangeAxis(variable);
  if (!axis) return null;
  const { r, value, position } = axis;
  return <View accessible accessibilityLabel={`Escala numérica. Lectura ${number(value)} ${r.unit}. Óptimo ${number(r.optimalMin)} a ${number(r.optimalMax)}. Límites absolutos ${number(r.absoluteMin)} a ${number(r.absoluteMax)}.`} style={{gap: 5, marginTop: 6}}>
    <View style={[styles.track, {height: 14, marginTop: 22, marginBottom: 6}]}>
      <View style={{position:'absolute', height:14, backgroundColor:colors.muted, opacity:.45, left:`${position(r.absoluteMin)}%`, width:`${position(r.absoluteMax) - position(r.absoluteMin)}%`}} />
      <View style={{position:'absolute', height:14, minWidth:2, backgroundColor:colors.accent, left:`${position(r.optimalMin)}%`, width:`${position(r.optimalMax) - position(r.optimalMin)}%`}} />
      {[r.absoluteMin, r.absoluteMax].map((limit, index) => <View key={index} style={{position:'absolute', top:-3, width:1, height:20, backgroundColor:colors.text, left:`${position(limit)}%`}} />)}
      <View style={{position:'absolute', top:-12, marginLeft:-6, borderTopWidth:9, borderTopColor:colors.text, borderLeftWidth:6, borderRightWidth:6, borderLeftColor:'transparent', borderRightColor:'transparent', left:`${position(value)}%`}} />
    </View>
    <Text style={styles.small}><Text style={{color:colors.accent}}>■ </Text>Óptimo · {number(r.optimalMin)}–{number(r.optimalMax)} {r.unit}</Text>
    <Text style={styles.small}>Límites absolutos · {number(r.absoluteMin)}–{number(r.absoluteMax)} {r.unit}</Text>
    <Text style={styles.small}>▼ Lectura · escala numérica</Text>
  </View>;
}

function AnalysisResult({ result }: {result: CropAnalysis}) {
  const { colors, styles } = useTheme();
  const { identification, measurement, agronomy } = result;
  const crop = identification.crop;
  if (!crop) return null;
  const photo = photos[cropPhotos[crop.scientificName]];
  const provenance: Record<string, string | null | undefined> = {
    ph: measurement.phSource, temperature: measurement.temperatureSource,
    humidity: measurement.humiditySource, soilMoisture: measurement.soilMoistureSource,
  };
  const { readingWarning, recommendations } = cropResultDisplay(result);
  const verdictColor = agronomy.compatibility === 'PRELIMINARY_COMPATIBLE' ? colors.good :
    agronomy.compatibility === 'PRELIMINARY_INCOMPATIBLE' ? colors.danger : colors.warning;
  return <>
    <View style={styles.card}>
      <View style={styles.columns}>
        <View style={styles.column}>
          {result.descriptionSource !== 'LOCAL_DOCUMENTED_CATALOG' && <Text style={styles.badge}>Identificación sin verificar</Text>}
          <Text accessibilityRole="header" style={styles.title}>{crop.commonName}</Text>
          <Text style={[styles.body, {fontStyle:'italic'}]}>{crop.scientificName}</Text>
          <Text style={styles.body}>{crop.description}</Text>
        </View>
        {photo && <View style={styles.column}><ReferencePhoto photo={photo} label={crop.commonName} /></View>}
      </View>
      <View style={[styles.softCard, {borderLeftWidth:4, borderLeftColor:verdictColor}]}>
        <Text style={[styles.eyebrow, {color: verdictColor}]}>APTITUD REAL · EVALUACIÓN PRELIMINAR</Text>
        <Text style={styles.heading}>{compatibility[agronomy.compatibility]}</Text>
        <Text style={styles.body}>{agronomy.interpretation.summary}</Text>
      </View>
      {readingWarning && <Text style={[styles.body, {color: colors.warning}]}>{readingWarning}</Text>}
    </View>
    <Text accessibilityRole="header" style={styles.heading}>Comparación numérica</Text>
    <Text style={styles.body}>Medición #{measurement.id} · {date(measurement.capturedAt)}</Text>
    <View style={styles.columns}>{agronomy.variables.map(variable => {
      const source = sources[provenance[variable.variable] ?? ''];
      return <View key={variable.variable} style={[styles.column, styles.card, {flexBasis:235}]}>
        <Text style={styles.label}>{labels[variable.variable] ?? variable.variable}</Text>
        <Text style={styles.reading}>{number(variable.measuredValue)} {variable.unit}</Text>
        <Text style={styles.badge}>{qualities[variable.quality]}{source ? ` · ${source}` : ''}</Text>
        {variable.documentedRange && variable.measuredValue != null ? <>
          <Text style={styles.label}>{states[variable.comparison] ?? variable.comparison}</Text>
          <RangeBar variable={variable} />
        </> : <Text style={styles.body}>{variable.measuredValue == null ? 'Sin lectura disponible.' : 'Sin rango documentado comparable.'}</Text>}
      </View>;
    })}</View>
    {recommendations.length > 0 && <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.heading}>Recomendaciones</Text>
      {recommendations.map((tip, index) => <Text key={tip} style={styles.body}>{index + 1}. {tip}</Text>)}
    </View>}
  </>;
}

type Props = {
  data: SensorData | null; client: SensorClient | null; phase: CapturePhase; capture: () => void;
  captureError: string; name: string; setName: (name: string) => void;
};

export function FloraSortScreen(props: Props) {
  return <Workspace key={`${props.data?.id ?? 'none'}:${props.phase}:${!!props.client}`} {...props} />;
}

function Workspace({ data, client, phase, capture, captureError, name, setName }: Props) {
  const { colors, styles } = useTheme();
  const busy = !client || phase === 'capturing' || phase === 'loading';
  const {result, loading, error, invalidate, edit, analyze} = useCropAnalysis(name, setName, data?.id, busy, (crop, id, signal) => {
    if (!client) throw new Error('Sin conexión con la estación.');
    return createCropsApi(client).analyze(crop, id, signal);
  });
  const disabled = loading || busy || !data;
  function submit() {if (!disabled) {Keyboard.dismiss(); void analyze();}}
  return <>
    <View style={[styles.card, {borderTopWidth: 3, borderTopColor: colors.accent}]}>
      <View style={styles.row}><Icon name="leaf" /><Text style={styles.eyebrow}>CONSULTA DE CULTIVO</Text></View>
      <Text accessibilityRole="header" style={styles.title}>Contrasta un cultivo con tu terreno.</Text>
      <Text style={styles.body}>Compara los requisitos del cultivo con tu medición guardada.</Text>
    </View>
    <View style={styles.card}>
      <Text style={styles.label}>Nombre común o científico</Text>
      <View style={styles.row}>
        <TextInput accessibilityLabel="Nombre común o científico" value={name} onChangeText={edit}
          placeholder="Ej. quinua o Chenopodium quinoa" placeholderTextColor={colors.muted} style={styles.input}
          maxLength={100} autoComplete="off" autoCorrect={false} returnKeyType="search" onSubmitEditing={submit} />
        <ActionButton title={loading ? 'Analizando…' : 'Analizar cultivo ↗'} primary disabled={disabled} onPress={submit} />
      </View>
      <Text style={styles.small}>Cambiar el nombre o la medición descarta el resultado anterior.</Text>
    </View>
    <View style={[styles.card, styles.row]}>
      <View style={styles.grow}><Text style={styles.eyebrow}>BASE DEL ANÁLISIS</Text><Text style={styles.label}>{data ? 'Última medición guardada' : 'Se necesita una medición guardada'}</Text></View>
      <ActionButton title={phase === 'capturing' ? 'Capturando…' : 'Capturar nueva medición'} disabled={busy} onPress={() => {invalidate(); capture();}} />
    </View>
    {!!captureError && <Text accessibilityRole="alert" style={styles.error}>No se obtuvo una nueva medición. {captureError}</Text>}
    {data ? result?.identification.status !== 'IDENTIFIED' && <MeasurementCard data={data} /> :
      <View style={styles.card}><Text accessibilityLiveRegion="polite" style={styles.label}>{phase === 'loading' ? 'Cargando mediciones…' : 'Aún no hay mediciones'}</Text></View>}
    {loading && <View style={[styles.card, styles.row]}>
      <ActivityIndicator color={colors.accent} />
      <Text accessibilityLiveRegion="polite" style={[styles.grow, styles.label]}>Analizando el cultivo…</Text>
      <ActionButton title="Cancelar" onPress={invalidate} />
    </View>}
    {error && <View style={styles.card}>
      <Text accessibilityRole="alert" style={styles.error}>{error.unavailable ? 'Análisis no disponible' : 'No se pudo completar el análisis'}. {error.text}</Text>
      <ActionButton title="Reintentar análisis" disabled={busy || !data} onPress={() => void analyze()} />
    </View>}
    {result?.identification.status === 'NEEDS_CLARIFICATION' && <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.heading}>Confirma el cultivo</Text>
      <Text style={styles.body}>Elige una de las especies sugeridas para volver a analizar.</Text>
      {result.identification.suggestions.map(suggestion => <ActionButton key={suggestion.scientificName}
        title={`${suggestion.commonName} · ${suggestion.scientificName} ↗`}
        onPress={() => {setName(suggestion.scientificName); void analyze(suggestion.scientificName);}} />)}
    </View>}
    {result?.identification.status === 'UNKNOWN' && <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.heading}>Cultivo no identificado</Text>
      <Text style={styles.body}>No se reconoce «{result.requestedName}» con suficiente certeza. Prueba un nombre científico o revisa la escritura.</Text>
    </View>}
    {result?.identification.status === 'IDENTIFIED' && <AnalysisResult result={result} />}
  </>;
}
