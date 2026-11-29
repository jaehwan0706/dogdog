export const colors = {
  ivory: '#F8F6F2',
  ivorySoft: '#F0ECE6',
  white: '#FFFFFF',
  orange: '#945840',
  orangeSoft: '#F2E7E0',
  info: '#416784',
  ink: '#2E2925',
  inkSoft: '#655D56',
  inkFaint: '#766C63',
  line: '#E8E1DA',
  shadow: '#4A3930',
  success: '#426F58',
  successSoft: '#E6EDE8',
  danger: '#B94A48',
  dangerSoft: '#F7E6E4',
} as const;

export type ColorName = keyof typeof colors;
