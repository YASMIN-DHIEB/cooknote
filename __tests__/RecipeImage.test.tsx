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

  it('renders the bundled shakshuka image', () => {
    const tree = renderRecipeImage('breakfast-shakshuka-mychoice.jpg');
    const image = tree.root.findByType(Image);

    expect(image.props.source).toBe(
      require('../assets/images/recipes/breakfast-shakshuka-mychoice.jpg'),
    );
  });

  it.each([
    ['banane.jpg', require('../assets/images/recipes/banane.jpg')],
    ['omlette.jpg', require('../assets/images/recipes/omlette.jpg')],
    ['yagurt.jpg', require('../assets/images/recipes/yagurt.jpg')],
  ])('renders the bundled %s image', (imagePath, bundledImage) => {
    const tree = renderRecipeImage(imagePath);
    const image = tree.root.findByType(Image);

    expect(image.props.source).toBe(bundledImage);
  });

  it.each([
    ['brik.jpg', require('../assets/images/recipes/brik.jpg')],
    ['salade.jpg', require('../assets/images/recipes/salade.jpg')],
    ['soupe.jpg', require('../assets/images/recipes/soupe.jpg')],
    ['tuna_pasta.jpg', require('../assets/images/recipes/tuna_pasta.jpg')],
  ])('renders the bundled %s image', (imagePath, bundledImage) => {
    const tree = renderRecipeImage(imagePath);
    const image = tree.root.findByType(Image);

    expect(image.props.source).toBe(bundledImage);
  });

  it.each([
    ['vcouscous.jpg', require('../assets/images/recipes/vcouscous.jpg')],
    ['chiken.jpg', require('../assets/images/recipes/chiken.jpg')],
    ['fish.jpg', require('../assets/images/recipes/fish.jpg')],
    ['vegetable.jpg', require('../assets/images/recipes/vegetable.jpg')],
    ['pastatomate.jpg', require('../assets/images/recipes/pastatomate.jpg')],
  ])('renders the bundled %s image', (imagePath, bundledImage) => {
    const tree = renderRecipeImage(imagePath);
    const image = tree.root.findByType(Image);

    expect(image.props.source).toBe(bundledImage);
  });

  it.each([
    ['cakeo.jpg', require('../assets/images/recipes/cakeo.jpg')],
    ['dates.jpg', require('../assets/images/recipes/dates.jpg')],
    ['crumbul.jpg', require('../assets/images/recipes/crumbul.jpg')],
    ['moussec.jpg', require('../assets/images/recipes/moussec.jpg')],
  ])('renders the bundled %s image', (imagePath, bundledImage) => {
    const tree = renderRecipeImage(imagePath);
    const image = tree.root.findByType(Image);

    expect(image.props.source).toBe(bundledImage);
  });

  it.each([
    ['carrotte.jpg', require('../assets/images/recipes/carrotte.jpg')],
    ['crumy.jpg', require('../assets/images/recipes/crumy.jpg')],
    ['popcorn.jpg', require('../assets/images/recipes/popcorn.jpg')],
    ['cucumbr.jpg', require('../assets/images/recipes/cucumbr.jpg')],
  ])('renders the bundled %s image', (imagePath, bundledImage) => {
    const tree = renderRecipeImage(imagePath);
    const image = tree.root.findByType(Image);

    expect(image.props.source).toBe(bundledImage);
  });

  it('renders private user images from their resolved URI', () => {
    const tree = renderRecipeImage('recipe-images/example.jpg');
    const image = tree.root.findByType(Image);

    expect(image.props.source).toEqual({
      uri: 'file:///documents/recipe-images/example.jpg',
    });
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
