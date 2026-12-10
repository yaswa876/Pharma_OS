// React Native 0.76+ and react-native-web both support boxShadow as a cross-platform property
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
  radiusSmall: 10,
  radiusMedium: 16,
  radiusLarge: 20,
  radiusExtraLarge: 24,
  shadowSubtle: {
    boxShadow: '0px 4px 12px rgba(108,77,255,0.06)',
    elevation: 3,
  },
  shadowCard: {
    boxShadow: '0px 6px 16px rgba(23,21,43,0.05)',
    elevation: 4,
  },
  shadowFloating: {
    boxShadow: '0px 8px 20px rgba(108,77,255,0.20)',
    elevation: 8,
  },
};

export default spacing;
