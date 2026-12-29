import { Image, StyleSheet } from 'react-native';
import type { MainTabParamList } from './types';

// Metro resolves these local assets at the appropriate display density.
const icons = {
  DiscoverTab: { active: require('../../assets/icons/discover-active.png'), inactive: require('../../assets/icons/discover-inactive.png') },
  MyRecipesTab: { active: require('../../assets/icons/recipes-active.png'), inactive: require('../../assets/icons/recipes-inactive.png') },
  ShoppingTab: { active: require('../../assets/icons/shopping-active.png'), inactive: require('../../assets/icons/shopping-inactive.png') },
  JournalTab: { active: require('../../assets/icons/journal-active.png'), inactive: require('../../assets/icons/journal-inactive.png') },
} satisfies Record<keyof MainTabParamList, { active: number; inactive: number }>;

type Props = {
  tab: keyof MainTabParamList;
  focused: boolean;
  color: string;
};

export function TabIcon({ tab, focused, color }: Props) {
  return (
    <Image
      accessible={false}
      importantForAccessibility="no"
      resizeMode="contain"
      source={icons[tab][focused ? 'active' : 'inactive']}
      style={[styles.icon, { tintColor: color }]}
    />
  );
}

const styles = StyleSheet.create({
  icon: { width: 24, height: 24 },
});
