// lib/theme.ts
export const themeColors = {
  primary: 'primary',
  'primary-container': 'primary-container',
  'on-primary': 'on-primary',
  'on-primary-container': 'on-primary-container',
  // ... 其他颜色
} as const;

export type ThemeColor = keyof typeof themeColors;
