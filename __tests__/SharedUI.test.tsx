jest.mock('react-native-mmkv', () => {
  const data = new Map<string, string>();
  return { createMMKV: () => ({
    getString: (key: string) => data.get(key),
    set: (key: string, value: string) => data.set(key, value),
    remove: (key: string) => data.delete(key),
  }) };
});

import React from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemeProvider } from '../src/theme/ThemeContext';
import { themes } from '../src/theme';
import { storage } from '../src/store/storage';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { AppButton } from '../src/components/atoms/AppButton';
import { AppTextInput } from '../src/components/atoms/AppTextInput';
import { FeedbackState } from '../src/components/molecules/FeedbackState';
import { AppLayout } from '../src/components/templates/AppLayout';

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

let renderer: ReactTestRenderer;

afterEach(() => {
  act(() => renderer.unmount());
});

it('renders content inside the shared layout', () => {
  act(() => { renderer = create(<AppLayout padded><Text>Content</Text></AppLayout>); });
  expect(renderer.root.findAllByType(Text).map(node => node.props.children)).toContain('Content');
});

it('supports a themed surface, safe-area edges and an optional header without adding a scroll view', () => {
  storage.set('theme-mode', 'dark');
  act(() => {
    renderer = create(
      <ThemeProvider>
        <AppLayout edges={['left', 'right']} padded header={<Text>Layout header</Text>}>
          <Text>Content</Text>
        </AppLayout>
      </ThemeProvider>,
    );
  });
  const safeArea = renderer.root.findByType(SafeAreaView);
  expect(safeArea.props.edges).toEqual(['left', 'right']);
  expect(safeArea.props.style[0].backgroundColor).toBe(themes.dark.background);
  expect(renderer.root.findAllByType(Text).map(node => node.props.children)).toEqual(['Layout header', 'Content']);
  expect(renderer.root.findAllByType(ScrollView)).toHaveLength(0);
  expect(renderer.root.findAllByType(KeyboardAvoidingView)).toHaveLength(0);
  storage.remove('theme-mode');
});

it('provides opt-in keyboard-aware scrolling with handled taps', () => {
  act(() => {
    renderer = create(<AppLayout scroll keyboardAware keyboardVerticalOffset={12}>
      <Text>Form content</Text>
    </AppLayout>);
  });
  const keyboard = renderer.root.findByType(KeyboardAvoidingView);
  expect(keyboard.props.keyboardVerticalOffset).toBe(12);
  expect(keyboard.props.behavior).toBe(Platform.OS === 'ios' ? 'padding' : undefined);
  expect(renderer.root.findByType(ScrollView).props.keyboardShouldPersistTaps).toBe('handled');
});

it('leaves virtualized lists in charge of scrolling', () => {
  act(() => {
    renderer = create(<AppLayout>
      <FlatList<string> data={['Recipe']} keyExtractor={item => item}
        renderItem={({ item }) => <Text>{item}</Text>} />
    </AppLayout>);
  });
  let parent = renderer.root.findByType(FlatList).parent;
  while (parent) {
    expect(parent.type).not.toBe(ScrollView);
    expect(parent.type).not.toBe(KeyboardAvoidingView);
    parent = parent.parent;
  }
});

it('exposes an accessible button and disables it while loading', () => {
  const onPress = jest.fn();
  act(() => { renderer = create(<AppButton label="Save" onPress={onPress} loading />); });
  const button = renderer.root.findAll(node => node.props.accessibilityLabel === 'Save' && node.props.accessibilityRole === 'button')[0];
  expect(button?.props.disabled).toBe(true);
  expect(renderer.root.findAllByType(ActivityIndicator).length).toBeGreaterThan(0);
  act(() => renderer.update(<AppButton label="Save" onPress={onPress} />));
  const active = renderer.root.findAll(node => node.props.accessibilityLabel === 'Save' && typeof node.props.onPress === 'function')[0];
  act(() => active?.props.onPress());
  expect(onPress).toHaveBeenCalledTimes(1);
});

it('forwards controlled input changes and exposes the input label', () => {
  const onChangeText = jest.fn();
  act(() => { renderer = create(<AppTextInput accessibilityLabel="Name" value="Ada" onChangeText={onChangeText} />); });
  const input = renderer.root.findByType(TextInput);
  expect(input.props.value).toBe('Ada');
  expect(input.props.accessibilityLabel).toBe('Name');
  act(() => input.props.onChangeText('Alice'));
  expect(onChangeText).toHaveBeenCalledWith('Alice');
});

it('offers the feedback action when supplied', () => {
  const retry = jest.fn();
  act(() => { renderer = create(<FeedbackState message="Unable to load" actionLabel="Retry" onAction={retry} />); });
  const button = renderer.root.findAll(node => node.props.accessibilityLabel === 'Retry' && typeof node.props.onPress === 'function')[0];
  act(() => button?.props.onPress());
  expect(retry).toHaveBeenCalledTimes(1);
});
