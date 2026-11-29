import { useState } from 'react';
import type { CapturePhase, SensorData } from '../../types/sensor';
import type { CropAnalysis } from '../../types/crops';
import { cropsApi } from '../../api/cropsApi';
import { useCropAnalysis } from '../../hooks/useCropAnalysis';
import { labels, qualities, states, compatibility, sources, date, number, cropPhotos, cropResultDisplay, calibrationLabels } from '../../utils/cropPresentation';
import { Icon } from '../layout/Icon';
import './crops.css';
import { RangeBar } from './RangeBar';

type Measurement = CropAnalysis['measurement'];
type Props = { data: SensorData | null; phase: CapturePhase; capture: () => Promise<void>; captureError: string | null };

function MeasurementCard({ data }: { data: Measurement }) {
  return <section className="crop-measurement" aria-label="Medición utilizada"><div className="crop-section-title"><h3>Medición #{data.id}</h3><span className="badge">{data.simulated === true ? 'Incluye simulación' : data.simulated === false ? 'Origen por sensor' : 'Procedencia sin confirmar'}</span></div><p className="muted"><time dateTime={data.capturedAt ?? undefined}>{date(data.capturedAt)}</time></p><dl className="crop-readings">{([
    ['ph', data.ph, 'pH', data.phSource], ['temperature', data.temperature, '°C', data.temperatureSource],
    ['humidity', data.humidity, '% HR', data.humiditySource], ['soilMoisture', data.soilMoisture, '% relativo', data.soilMoistureSource],
  ] as const).map(([key, value, unit, source]) => <div key={key}><dt>{labels[key]}</dt><dd>{number(value)} <small>{unit}</small></dd><span>{value == null ? 'Sin lectura' : sources[source ?? ''] ?? 'Origen no registrado'}</span>{key === 'soilMoisture' && <span>Calibración: {calibrationLabels[data.soilStatus ?? ''] ?? 'Sin confirmar'}</span>}</div>)}</dl></section>;
}

function CropPhoto({ species, name }: { species: string; name: string }) {
  const [failed, setFailed] = useState(false);
  const photo = cropPhotos[species];
  return photo && !failed ? <figure className="crop-photo"><img src={`/images/${photo}.webp`} alt={name} onError={() => setFailed(true)} /><figcaption>Fotografía de referencia</figcaption></figure> : null;
}

function AnalysisResult({ result }: { result: CropAnalysis }) {
  const { identification, agronomy, measurement } = result;
  const crop = identification.crop;
  if (!crop) return null;
  const { readingWarning, recommendations } = cropResultDisplay(result);
  const provenance: Record<string, string | null | undefined> = {
    ph: measurement.phSource, temperature: measurement.temperatureSource,
    humidity: measurement.humiditySource, soilMoisture: measurement.soilMoistureSource,
  };
  return <div className="crop-result" aria-label="Resultado del análisis">
    <section className="crop-identity">
      <div className="crop-identity-layout">
        <div>
          {result.descriptionSource !== 'LOCAL_DOCUMENTED_CATALOG' && <span className="badge">Identificación sin verificar</span>}
          <h2>{crop.commonName}</h2>
          <p className="crop-scientific">{crop.scientificName}</p>
          <p>{crop.description}</p>
        </div>
        <CropPhoto key={crop.scientificName} species={crop.scientificName} name={crop.commonName} />
      </div>
      <div className={`crop-verdict verdict-${agronomy.compatibility.toLowerCase()}`}>
        <span className="eyebrow">APTITUD REAL · EVALUACIÓN PRELIMINAR</span>
        <h3>{compatibility[agronomy.compatibility]}</h3>
        <p>{agronomy.interpretation.summary}</p>
      </div>
      {readingWarning && <p className="crop-data-warning" role="note">{readingWarning}</p>}
    </section>
    <section aria-label="Evaluación de las cuatro variables">
      <div className="crop-section-title">
        <h2>Comparación numérica</h2>
        <div className="crop-measurement-meta">
          <strong>Medición #{measurement.id}</strong>
          <time dateTime={measurement.capturedAt ?? undefined}>{date(measurement.capturedAt)}</time>
        </div>
      </div>
      <div className="crop-variables">{agronomy.variables.map(variable => {
        const source = sources[provenance[variable.variable] ?? ''];
        return <article className="crop-variable" key={variable.variable}>
          <h3>{labels[variable.variable] ?? variable.variable}</h3>
          <div className="crop-value">{number(variable.measuredValue)} <small>{variable.unit}</small></div>
          <span className="crop-quality">{qualities[variable.quality]}{source && ` · ${source}`}</span>
          {variable.documentedRange && variable.measuredValue != null ? <>
            <strong className="crop-variable-state">{states[variable.comparison] ?? variable.comparison}</strong>
            <RangeBar variable={variable} />
          </> : <p className="crop-no-range">{variable.measuredValue == null ? 'Sin lectura disponible.' : 'Sin rango documentado comparable.'}</p>}
        </article>;
      })}</div>
    </section>
    {recommendations.length > 0 && <section className="crop-guidance">
      <h2>Recomendaciones</h2>
      <ol>{recommendations.map(item => <li key={item}>{item}</li>)}</ol>
    </section>}
  </div>;
}

function Workspace({ data, phase, capture, captureError, name, setName }: Props & { name: string; setName: (name: string) => void }) {
  const busy = phase === 'capturing' || phase === 'loading';
  const { result, loading, error, invalidate, edit, analyze } = useCropAnalysis(name, setName, data?.id, busy, cropsApi.analyze);
  return <div className="crop-workspace">
    <section className="crop-entry"><div><div className="eyebrow">FLORASORT / CONSULTA DE CULTIVO</div><h2>Contrasta un cultivo con tu terreno.</h2><p>Compara los requisitos del cultivo con tu medición guardada.</p></div><span className="crop-entry-icon"><Icon name="leaf" /></span>
      <form onSubmit={event => { event.preventDefault(); void analyze(); }} className="crop-form"><label htmlFor="crop-name">Nombre común o científico</label><div className="crop-input-row"><input id="crop-name" value={name} onChange={event => edit(event.target.value)} placeholder="Ej.: quinua o Chenopodium quinoa" maxLength={100} autoComplete="off" spellCheck={false} aria-describedby="crop-help" /><button type="submit" className="primary" disabled={loading || busy || !data}>{loading ? 'Analizando…' : 'Analizar cultivo'} <span aria-hidden="true">↗</span></button></div><small id="crop-help">El análisis utiliza la medición guardada indicada abajo. Cambiar el nombre o capturar otra medición descarta el resultado anterior.</small></form>
    </section>
    <div className="crop-capture-row"><div><span className="eyebrow">BASE DEL ANÁLISIS</span><p>{data ? 'Última medición guardada' : 'Se necesita una medición guardada'}</p></div><button type="button" onClick={() => { invalidate(); void capture(); }} disabled={busy}>{phase === 'capturing' ? 'Capturando…' : 'Capturar nueva medición'}</button></div>
    {captureError && <p role="alert" className="crop-notice">No se obtuvo una nueva medición: {captureError}</p>}
    {data ? result?.identification.status !== 'IDENTIFIED' && <MeasurementCard data={data} /> : <div className="crop-empty" role="status"><Icon name="sensors" /><h3>{phase === 'loading' ? 'Cargando mediciones…' : 'Aún no hay mediciones'}</h3><p>Realiza una captura para analizar un cultivo con datos del dispositivo o del simulador conectado.</p></div>}
    {loading && <div role="status" className="crop-progress"><span className="crop-pulse" /><strong>Analizando el cultivo…</strong><button onClick={invalidate} type="button">Cancelar</button></div>}
    {error && <div role="alert" className="crop-notice"><strong>{error.unavailable ? 'Análisis no disponible' : 'No se pudo completar el análisis'}</strong><p>{error.text}</p><button type="button" onClick={() => void analyze()} disabled={!data || busy}>Reintentar análisis</button></div>}
    {result?.identification.status === 'NEEDS_CLARIFICATION' && <section className="crop-empty" aria-label="Sugerencias de cultivo"><h2>Confirma el cultivo</h2><p>El nombre puede tener un error o referirse a varias especies. Selecciona una para volver a analizar.</p><div className="crop-suggestions">{result.identification.suggestions.map(suggestion => <button type="button" key={suggestion.scientificName} aria-label={`${suggestion.commonName} — ${suggestion.scientificName}`} onClick={() => { edit(suggestion.scientificName); void analyze(suggestion.scientificName); }}><strong>{suggestion.commonName}</strong><span>{suggestion.scientificName}</span><span aria-hidden="true">↗</span></button>)}</div></section>}
    {result?.identification.status === 'UNKNOWN' && <section className="crop-empty" role="status"><h2>Cultivo no identificado</h2><p>No se reconoce «{result.requestedName}» con suficiente certeza. Prueba un nombre científico o revisa la escritura. No se han generado rangos ni compatibilidad.</p></section>}
    {result?.identification.status === 'IDENTIFIED' && <AnalysisResult result={result} />}
    {!result && !loading && !error && data && <p className="crop-idle">Escribe el cultivo y ejecuta el análisis. La lectura por sí sola no determina qué especie plantar.</p>}
  </div>;
}

export function FloraSortPanel(props: Props) {
  const [name, setName] = useState('');
  // Remount the request workspace on any capture transition; late responses cannot restore old results.
  return <Workspace key={`${props.data?.id ?? 'none'}:${props.phase}`} {...props} name={name} setName={setName} />;
}
