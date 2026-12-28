import type { ImageSourcePropType } from 'react-native';
import type { MenuProduct } from './products';

// Original AI-generated illustrations, one per menu item. See PHOTO_CREDITS.md.
export const heroImage = require('../assets/licensed-menu/borek.jpg');

const productPhotos: Record<string, ImageSourcePropType> = {
  'kol-boregi-porsiyon': require('../assets/menu-originals/kol-boregi-porsiyon.jpg'),
  'kir-pidesi': require('../assets/menu-originals/kir-pidesi.jpg'),
  'kurt-boregi-porsiyon': require('../assets/menu-originals/kurt-boregi-porsiyon.jpg'),
  'su-boregi-porsiyon': require('../assets/menu-originals/su-boregi-porsiyon.jpg'),
  'boyoz': require('../assets/menu-originals/boyoz.jpg'),
  'pogaca-sade': require('../assets/menu-originals/pogaca-sade.jpg'),
  'pogaca-peynirli': require('../assets/menu-originals/pogaca-peynirli.jpg'),
  'pogaca-kasarli': require('../assets/menu-originals/pogaca-kasarli.jpg'),
  'pogaca-zeytinli': require('../assets/menu-originals/pogaca-zeytinli.jpg'),
  'acma-sade': require('../assets/menu-originals/acma-sade.jpg'),
  'acma-kasarli': require('../assets/menu-originals/acma-kasarli.jpg'),
  'acma-zeytinli': require('../assets/menu-originals/acma-zeytinli.jpg'),
  'acma-cikolatali': require('../assets/menu-originals/acma-cikolatali.jpg'),
  'pizza': require('../assets/menu-originals/pizza.jpg'),
  'simit-sade': require('../assets/menu-originals/simit-sade.jpg'),
  'simit-tereyagli': require('../assets/menu-originals/simit-tereyagli.jpg'),
  'simit-kasarli': require('../assets/menu-originals/simit-kasarli.jpg'),
  'simit-zeytinli': require('../assets/menu-originals/simit-zeytinli.jpg'),
  'sandvic': require('../assets/menu-originals/sandvic.jpg'),
  'ekler-kg': require('../assets/menu-originals/ekler-kg.jpg'),
  'snickers-ekler-kg': require('../assets/menu-originals/snickers-ekler-kg.jpg'),
  'supangle': require('../assets/menu-originals/supangle.jpg'),
  'profiterol': require('../assets/menu-originals/profiterol.jpg'),
  'sutlac': require('../assets/menu-originals/sutlac.jpg'),
  'muhallebi-cesitleri': require('../assets/menu-originals/muhallebi-cesitleri.jpg'),
  'kazandibi': require('../assets/menu-originals/kazandibi.jpg'),
  'tahinli': require('../assets/menu-originals/tahinli.jpg'),
  'elmali': require('../assets/menu-originals/elmali.jpg'),
  'portakalli': require('../assets/menu-originals/portakalli.jpg'),
  'havuc-kek': require('../assets/menu-originals/havuc-kek.jpg'),
  'izmir-bombasi': require('../assets/menu-originals/izmir-bombasi.jpg'),
  'trilece': require('../assets/menu-originals/trilece.jpg'),
  'kucuk-cay': require('../assets/menu-originals/kucuk-cay.jpg'),
  'buyuk-cay': require('../assets/menu-originals/buyuk-cay.jpg'),
};

export function getProductImage(product: Pick<MenuProduct, 'id'> & { image_url?: string | null }): ImageSourcePropType | null {
  return product.image_url ? { uri: product.image_url } : productPhotos[product.id] ?? null;
}

export function isIllustrativeProductImage(product: Pick<MenuProduct, 'id'> & { image_url?: string | null }): boolean {
  return !product.image_url && Boolean(productPhotos[product.id]);
}
