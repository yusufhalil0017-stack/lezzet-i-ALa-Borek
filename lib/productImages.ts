import type { MenuProduct } from './products';

// Unsplash photos, selected as temporary editorial food photography. Replace with
// the shop's own product photos when they are available.
export const heroImage =
  'https://images.unsplash.com/photo-1504469288085-feb62ad2903d?auto=format&fit=crop&w=1600&q=85';

const bakeryPhotos = [
  'https://images.unsplash.com/photo-1504469288085-feb62ad2903d?auto=format&fit=crop&w=900&q=82',
  'https://images.unsplash.com/photo-1747459707225-65744d0ae6be?auto=format&fit=crop&w=900&q=82',
  'https://images.unsplash.com/photo-1745950099402-6fb5625d534b?auto=format&fit=crop&w=900&q=82',
];

const dessertPhotos = [
  'https://images.unsplash.com/photo-1572897305554-9b38c937edba?auto=format&fit=crop&w=900&q=82',
  'https://images.unsplash.com/photo-1702745284711-fc5668288afa?auto=format&fit=crop&w=900&q=82',
  'https://images.unsplash.com/photo-1778164033787-63a63e878633?auto=format&fit=crop&w=900&q=82',
];

const drinkPhotos = [
  'https://images.unsplash.com/photo-1780145968658-beedcf9e8119?auto=format&fit=crop&w=900&q=82',
  'https://images.unsplash.com/photo-1600577274685-cf873ad706ed?auto=format&fit=crop&w=900&q=82',
];

const photoSets = { bakery: bakeryPhotos, dessert: dessertPhotos, drinks: drinkPhotos };

export function getProductImage(product: MenuProduct): string {
  const photos = photoSets[product.category];
  const hash = [...product.id].reduce((value, char) => value + char.charCodeAt(0), 0);
  return photos[hash % photos.length];
}
