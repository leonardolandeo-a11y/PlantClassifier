import { Image, Text, View, type ImageSourcePropType } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { iconPaths, type IconName } from '../../../frontend/src/utils/iconPaths';
import { useTheme } from '../theme';

import robot from '../../../frontend/public/images/robot.webp';
import tomate from '../../../frontend/public/images/tomate.webp';
import frijol from '../../../frontend/public/images/frijol.webp';
import sandia from '../../../frontend/public/images/sandia.webp';
import melon from '../../../frontend/public/images/melon.webp';
import lechuga from '../../../frontend/public/images/lechuga.webp';

export const photos: Record<string, ImageSourcePropType> = {robot, tomate, frijol, sandia, melon, lechuga};

export function Icon({ name, color, size = 22 }: {name: IconName; color?: string; size?: number}) {
  const { colors } = useTheme();
  return <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
    <Path d={iconPaths[name]} fill="none" stroke={color ?? colors.accent} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}

export function ReferencePhoto({ photo, label, prototype = false }: {photo: ImageSourcePropType; label: string; prototype?: boolean}) {
  const { styles } = useTheme();
  return <View style={{gap: 5}}>
    <Image source={photo} accessibilityLabel={label} accessible resizeMode={prototype ? 'contain' : 'cover'}
      style={{width: '100%', height: prototype ? 190 : 162, borderRadius: 5}} />
    <Text style={[styles.small, prototype && {color: '#c8cdd3'}]}>{prototype ? 'Referencia del prototipo · fotografía' : 'Fotografía de referencia del cultivo'}</Text>
  </View>;
}

export function StationHero({ title, children }: {title: string; children: React.ReactNode}) {
  const { styles } = useTheme();
  return <View style={[styles.hero, styles.columns]}>
    <View style={[styles.grow, {alignSelf: 'center'}]}>
      <Text style={[styles.eyebrow, {color: '#ff928b'}]}>FLORASORT / ESTACIÓN DE ANÁLISIS</Text>
      <Text accessibilityRole="header" style={[styles.title, {color: '#f1f2f3'}]}>{title}</Text>
      {children}
    </View>
    <View style={{flexGrow: 1, flexShrink: 1, flexBasis: 275}}>
      <ReferencePhoto photo={photos.robot} label="Prototipo agrícola de FloraSort, vehículo de cuatro ruedas y carrocería grafito" prototype />
    </View>
  </View>;
}
