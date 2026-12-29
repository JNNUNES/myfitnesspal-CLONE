import { Tabs } from 'expo-router';
import { useWindowDimensions } from 'react-native';
import { color, size, type } from '../../ui/theme';

const WIDE = 900;

export default function TabsLayout() {
  const wide = useWindowDimensions().width >= WIDE;
  return (
    <Tabs
      screenOptions={{
        headerShadowVisible: false,
        tabBarPosition: wide ? 'left' : 'bottom',
        tabBarLabelPosition: 'beside-icon',
        tabBarIconStyle: { display: 'none' },
        tabBarLabelStyle: { ...type.strong, marginLeft: 0 },
        tabBarItemStyle: { minHeight: size.touch },
        tabBarActiveTintColor: color.accent,
        // Na barra lateral, o padrão pinta o fundo com a cor do texto
        tabBarActiveBackgroundColor: wide ? color['surface-2'] : 'transparent',
        tabBarInactiveTintColor: color['text-muted'],
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Diário' }} />
      <Tabs.Screen name="progresso" options={{ title: 'Progresso' }} />
      <Tabs.Screen name="conta" options={{ title: 'Conta' }} />
    </Tabs>
  );
}
