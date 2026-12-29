jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({ getString: () => undefined, set: jest.fn(), remove: jest.fn() }),
}));

jest.mock('../src/services/recipeImageService', () => ({
  resolveRecipeImageUri: (path: string | null) =>
    path === null ? null : `file:///documents/${path}`,
}));

import { act, create } from 'react-test-renderer';
import type { ReactTestRenderer } from 'react-test-renderer';
import { Image, Text } from 'react-native';
import { RecipeImage } from '../src/components/atoms/RecipeImage';

function renderRecipeImage(imagePath: string | null): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = create(<RecipeImage imagePath={imagePath} />);
  });
  if (tree === undefined) {
    throw new Error('RecipeImage did not render.');
  }
  return tree;
}

describe('RecipeImage', () => {
  it('renders a neutral placeholder when no stored path is present', () => {
    const tree = renderRecipeImage(null);

    expect(tree.root.findByType(Text).props.children).toBe('🍽️');
    expect(tree.root.findAllByType(Image)).toHaveLength(0);
  });

  it('shows a placeholder when the native image reports an error', () => {
    const tree = renderRecipeImage('recipe-images/example.jpg');
    const image = tree.root.findByType(Image);

    act(() => image.props.onError());

    expect(tree.root.findByType(Text).props.children).toBe('🍽️');
  });

  it('ignores a late image error after unmount', () => {
    const tree = renderRecipeImage('recipe-images/example.jpg');
    const onError = tree.root.findByType(Image).props.onError as () => void;

    act(() => tree.unmount());
    expect(() => onError()).not.toThrow();
  });
});
