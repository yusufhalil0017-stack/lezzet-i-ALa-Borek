import type { ImageSourcePropType } from 'react-native';
import type { MenuProduct } from './products';

// Keep the bakery hero artwork separate from product photos. Product images
// are bundled locally so the menu works without a remote image host.
export const heroImage =
  'https://images.unsplash.com/photo-1504469288085-feb62ad2903d?auto=format&fit=crop&w=1600&q=85';

const productPhotos: Partial<Record<string, ImageSourcePropType>> = {
  'kir-pidesi': require('../assets/products/kir-pidesi.jpg'),
  'kol-boregi-porsiyon': require('../assets/products/kol-boregi-porsiyon.jpg'),
  'kurt-boregi-porsiyon': require('../assets/products/kurt-boregi-porsiyon.jpg'),
  'su-boregi-porsiyon': require('../assets/products/su-boregi-porsiyon.jpg'),
  boyoz: require('../assets/products/boyoz.jpg'),
  'pogaca-sade': require('../assets/products/pogaca-sade.jpg'),
  'pogaca-peynirli': require('../assets/products/pogaca-peynirli.jpg'),
  'pogaca-kasarli': require('../assets/products/pogaca-kasarli.jpg'),
  'pogaca-zeytinli': require('../assets/products/pogaca-zeytinli.jpg'),
  'acma-sade': require('../assets/products/acma-sade.jpg'),
  'acma-kasarli': require('../assets/products/acma-kasarli.jpg'),
  'acma-zeytinli': require('../assets/products/acma-zeytinli.jpg'),
  'acma-cikolatali': require('../assets/products/acma-cikolatali.jpg'),
  pizza: require('../assets/products/pizza.jpg'),
  'simit-sade': require('../assets/products/simit-sade.jpg'),
  'simit-tereyagli': require('../assets/products/simit-tereyagli.jpg'),
  'simit-kasarli': require('../assets/products/simit-kasarli.jpg'),
  'simit-zeytinli': require('../assets/products/simit-zeytinli.jpg'),
  sandvic: require('../assets/products/sandvic.jpg'),
  'ekler-kg': require('../assets/products/ekler-kg.jpg'),
  'snickers-ekler-kg': require('../assets/products/snickers-ekler-kg.jpg'),
  supangle: require('../assets/products/supangle.jpg'),
  profiterol: require('../assets/products/profiterol.jpg'),
  sutlac: require('../assets/products/sutlac.jpg'),
  'muhallebi-cesitleri': require('../assets/products/muhallebi-cesitleri.jpg'),
  kazandibi: require('../assets/products/kazandibi.jpg'),
  tahinli: require('../assets/products/tahinli.jpg'),
  elmali: require('../assets/products/elmali.jpg'),
  portakalli: require('../assets/products/portakalli.jpg'),
  'havuc-kek': require('../assets/products/havuc-kek.jpg'),
  'izmir-bombasi': require('../assets/products/izmir-bombasi.jpg'),
  trilece: require('../assets/products/trilece.jpg'),
  'kucuk-cay': require('../assets/products/kucuk-cay.jpg'),
  'buyuk-cay': require('../assets/products/buyuk-cay.jpg'),
};

export function getProductImage(product: Pick<MenuProduct, 'id'> & { image_url?: string | null }): ImageSourcePropType | null {
  return product.image_url ? { uri: product.image_url } : productPhotos[product.id] ?? null;
}
