import React from 'react';
import { NativeModules, Platform, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { HydrationGate } from '../src/navigation/HydrationGate';
import { notifyNativeSplashReady } from '../src/native/splashReadiness';
import * as migration from '../src/store/migrateFavorites';

jest.mock('react-native-mmkv', () => {
  const data = new Map<string, string>();
  return { createMMKV: () => ({
    getString: (key: string) => data.get(key),
    set: (key: string, value: string) => data.set(key, value),
    remove: (key: string) => data.delete(key),
  }) };
});
jest.mock('react-native-quick-crypto', () => require('crypto'));

let renderer: ReactTestRenderer | undefined;
afterEach(async () => {
  await act(async () => { renderer?.unmount(); });
  renderer = undefined;
  jest.restoreAllMocks();
});

it('keeps Android held until migration resolves, and releases for recovery on failure', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  let reject!: (error: Error) => void;
  const pending = new Promise<void>((_resolve, fail) => { reject = fail; });
  jest.spyOn(migration, 'migrateLegacyFavorites').mockReturnValueOnce(pending).mockResolvedValueOnce(undefined);
  const renderable = jest.fn();
  await act(async () => { renderer = create(<HydrationGate onRenderable={renderable}><Text>Session</Text></HydrationGate>); });
  expect(renderable).not.toHaveBeenCalled();
  await act(async () => { reject(new Error('Storage unavailable')); await pending.catch(() => {}); });
  expect(renderable).toHaveBeenCalledTimes(1);
  expect(renderer?.root.findAllByType(Text).some(node => node.props.children === 'Session')).toBe(false);
  const retry = renderer?.root.findAll(node => typeof node.props.onPress === 'function').at(-1);
  if (!retry) throw new Error('Retry not found');
  await act(async () => { retry.props.onPress(); });
  expect(renderer?.root.findAllByType(Text).some(node => node.props.children === 'Session')).toBe(true);
});

it('waits for the renderable root layout on iOS', async () => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  jest.spyOn(migration, 'migrateLegacyFavorites').mockResolvedValue(undefined);
  const renderable = jest.fn();
  await act(async () => { renderer = create(<HydrationGate onRenderable={renderable}><Text>Session</Text></HydrationGate>); });
  expect(renderable).not.toHaveBeenCalled();
  const root = renderer?.root.findAll(node => typeof node.props.onLayout === 'function').at(-1);
  if (!root) throw new Error('Renderable root layout not found');
  await act(async () => { root.props.onLayout(); });
  expect(renderable).toHaveBeenCalledTimes(1);
});

it('signals the native module only once', () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  const markReady = jest.fn();
  const previous = NativeModules.CookNoteSplash;
  NativeModules.CookNoteSplash = { markReady };
  try {
    notifyNativeSplashReady();
    notifyNativeSplashReady();
    expect(markReady).toHaveBeenCalledTimes(1);
  } finally {
    NativeModules.CookNoteSplash = previous;
  }
});
