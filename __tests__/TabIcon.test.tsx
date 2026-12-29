import { Image, StyleSheet } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { TabIcon } from '../src/navigation/TabIcon';
import type { MainTabParamList } from '../src/navigation/types';
import { themes } from '../src/theme';

const tabs: (keyof MainTabParamList)[] = ['DiscoverTab', 'MyRecipesTab', 'ShoppingTab', 'JournalTab'];

it.each(tabs)('uses distinct decorative 24 dp icons for %s', tab => {
  let tree: ReactTestRenderer;
  act(() => { tree = create(<TabIcon tab={tab} focused={false} color={themes.light.muted} />); });
  const inactive = tree!.root.findByType(Image).props.source;
  act(() => { tree!.update(<TabIcon tab={tab} focused color={themes.dark.primary} />); });
  const image = tree!.root.findByType(Image);
  expect(image.props.source).not.toEqual(inactive);
  expect(StyleSheet.flatten(image.props.style)).toMatchObject({ width: 24, height: 24, tintColor: themes.dark.primary });
  expect(image.props.accessible).toBe(false);
  act(() => { tree!.unmount(); });
});
