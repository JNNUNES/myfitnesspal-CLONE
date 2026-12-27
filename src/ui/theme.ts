import type { TextStyle } from 'react-native';
import tokens from '../../replica/design/tokens.json';

export const { color, space, radius, size } = tokens;
export const type = tokens.type as Record<keyof typeof tokens.type, TextStyle>;
