import type { CapturePhase, SensorData } from '../../types/sensor';

export type CropLabel = 'frijol' | 'tomate' | 'sandía' | 'melón' | 'lechuga';
export interface CropRecommendation {
  name: string;
  summary: string;
  watering: string;
  light: string;
  soil: string;
  care: string;
}

// General growing guidance, independent of sensor values and model thresholds.
// References: https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-beans
// https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-tomatoes
// https://www.extension.umd.edu/resource/growing-melons-home-garden
// https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-lettuce-endive-and-radicchio
export const cropRecommendations: Record<CropLabel, CropRecommendation> = {
  frijol: {
    name: 'Frijol',
    summary: 'Siembra directamente en suelo templado y deja espacio entre plantas según la variedad.',
    watering: 'Mantén humedad regular, especialmente durante la floración y la formación de vainas; evita encharcar.',
    light: 'Elige un lugar con sol directo y buena ventilación.',
    soil: 'Prefiere suelo suelto y bien drenado. Evita el exceso de fertilizante nitrogenado.',
    care: 'Coloca tutores si es trepador y evita manipular las hojas mojadas para reducir enfermedades.',
  },
  tomate: {
    name: 'Tomate',
    summary: 'Trasplanta cuando haya pasado el riesgo de heladas e instala un tutor o una jaula desde el inicio.',
    watering: 'Riega al pie de forma profunda y regular; evita alternar sequía con exceso de agua.',
    light: 'Busca una ubicación con abundante sol directo para favorecer la floración.',
    soil: 'Usa suelo fértil con compost maduro y buen drenaje.',
    care: 'Sujeta los tallos al soporte, deja espacio para ventilar y revisa hojas y frutos por posibles plagas.',
  },
  'sandía': {
    name: 'Sandía',
    summary: 'Siembra con tiempo cálido y reserva una zona amplia para que sus guías se extiendan.',
    watering: 'Riega en profundidad durante el crecimiento y el desarrollo de los frutos, sin saturar el suelo.',
    light: 'Necesita una zona soleada y una temporada cálida para desarrollar sus frutos.',
    soil: 'Busca suelo suelto, cálido y bien drenado, enriquecido con compost maduro.',
    care: 'Evita pisar las guías y protege las flores y sus polinizadores; las flores femeninas necesitan polinización.',
  },
  'melón': {
    name: 'Melón',
    summary: 'Establece el cultivo en suelo cálido y deja separación entre plantas para favorecer la ventilación.',
    watering: 'Mantén humedad uniforme mientras crecen los frutos y dirige el agua al suelo, sin mojar las hojas.',
    light: 'Elige pleno sol y un lugar protegido del frío.',
    soil: 'Prepara un suelo con materia orgánica y buen drenaje; evita zonas donde se acumule agua.',
    care: 'Usa acolchado limpio para separar los frutos del suelo húmedo y revisa las hojas por manchas.',
  },
  lechuga: {
    name: 'Lechuga',
    summary: 'Cultiva preferentemente en época fresca y realiza siembras escalonadas para cosechar hojas tiernas.',
    watering: 'Riega suavemente y con regularidad: sus raíces superficiales sufren si el suelo se seca.',
    light: 'Dale buena luz; en épocas calurosas, una sombra parcial por la tarde puede ayudar.',
    soil: 'Prefiere suelo suelto, rico en materia orgánica y capaz de retener humedad sin encharcarse.',
    care: 'Vigila babosas y caracoles. Cosecha antes de que la planta forme el tallo floral y las hojas amarguen.',
  },
};

export function getCropRecommendation(data: SensorData | null, phase: CapturePhase): CropRecommendation | null {
  if (phase !== 'ready' || data?.predictionStatus !== 'SUCCEEDED'
    || data.predictionModel !== 'synthetic-five-crops-v2' || !data.prediction
    || !Object.hasOwn(cropRecommendations, data.prediction)) return null;
  return cropRecommendations[data.prediction as CropLabel];
}
