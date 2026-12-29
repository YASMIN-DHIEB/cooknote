import React from 'react';
import { Pressable, StatusBar, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { ThemeProvider, ThemeStatusBar, useTheme } from '../src/theme/ThemeContext';
import { ProfileScreen } from '../src/screens/ProfileScreen';
import { storage } from '../src/store/storage';
import { themes } from '../src/theme';

jest.mock('react-native-mmkv', () => {
  const mockData = new Map<string, string>();
  return { createMMKV: () => ({
    getString: (key: string) => mockData.get(key),
    set: (key: string, value: string) => mockData.set(key, value),
    remove: (key: string) => mockData.delete(key),
  }) };
});
jest.mock('react-native-quick-crypto', () => require('crypto'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

function ThemeProbe() {
  const { mode, colors, setMode } = useTheme();
  return <Pressable accessibilityLabel="Switch theme" onPress={() => setMode(mode === 'light' ? 'dark' : 'light')}>
    <Text style={{ color: colors.text }}>{mode}</Text>
  </Pressable>;
}

let renderer: ReactTestRenderer;
function mount() {
  act(() => { renderer = create(<ThemeProvider><ThemeStatusBar /><ThemeProbe /><ProfileScreen /></ThemeProvider>); });
}
function press(label: string) {
  const button = renderer.root.findAll(node => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function').at(-1);
  if (!button) throw new Error(`Missing button: ${label}`);
  act(() => button.props.onPress());
}
function statusStyle() {
  return renderer.root.findByType(StatusBar).props.barStyle;
}

beforeEach(() => { storage.remove('theme-mode'); });
afterEach(() => { act(() => renderer?.unmount()); storage.remove('theme-mode'); });

it('defaults to light with the matching status bar and switches persistently', () => {
  mount();
  expect(statusStyle()).toBe('dark-content');
  expect(renderer.root.findAllByType(Text).some(node => node.props.children === 'light' && node.props.style.color === themes.light.text)).toBe(true);
  press('Switch theme');
  expect(storage.getString('theme-mode')).toBe('dark');
  expect(statusStyle()).toBe('light-content');
  act(() => renderer.unmount());
  mount();
  expect(statusStyle()).toBe('light-content');
  press('Switch theme');
  expect(storage.getString('theme-mode')).toBe('light');
  expect(statusStyle()).toBe('dark-content');
});

it('provides theme changes to the profile selector and exposes its selected state', () => {
  mount();
  press('Dark theme');
  const dark = renderer.root.findAll(node => node.props.accessibilityLabel === 'Dark theme' && typeof node.props.onPress === 'function').at(-1);
  expect(dark?.props.accessibilityState).toEqual({ checked: true });
  expect(storage.getString('theme-mode')).toBe('dark');
  press('Light theme');
  expect(storage.getString('theme-mode')).toBe('light');
});

it('falls back to light for an invalid stored value', () => {
  storage.set('theme-mode', 'invalid');
  mount();
  expect(statusStyle()).toBe('dark-content');
});
