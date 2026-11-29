import React from 'react';
export default function Svg({ accessibilityLabel }: {accessibilityLabel?: string}) {
  return accessibilityLabel ? <span role="img" aria-label={accessibilityLabel} /> : null;
}
export const Circle = () => null;
export const G = () => null;
export const Path = () => null;
export const Rect = () => null;
export const Text = () => null;
