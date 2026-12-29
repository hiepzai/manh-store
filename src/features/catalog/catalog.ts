import { Headphones, Laptop, Mouse, Smartphone } from 'lucide-react';
import policy from '../../../shared/store-policy.json';
import laptop from '../../assets/laptop.jpg';
import headphones from '../../assets/headphones.jpg';
import phone from '../../assets/phone.jpg';
import keyboard from '../../assets/keyboard.jpg';
import mouse from '../../assets/mouse.jpg';
import earbuds from '../../assets/earbuds.jpg';
import speaker from '../../assets/speaker.jpg';

export const categories = {
  laptop: { name: policy.categories.laptop, icon: Laptop },
  mobile: { name: policy.categories.mobile, icon: Smartphone },
  audio: { name: policy.categories.audio, icon: Headphones },
  accessories: { name: policy.categories.accessories, icon: Mouse },
};

export const productImages = {
  laptop: { name: 'Laptop', src: laptop },
  headphones: { name: 'Tai nghe chụp tai', src: headphones },
  phone: { name: 'Điện thoại', src: phone },
  keyboard: { name: 'Bàn phím', src: keyboard },
  mouse: { name: 'Chuột', src: mouse },
  earbuds: { name: 'Tai nghe nhét tai', src: earbuds },
  speaker: { name: 'Loa Bluetooth', src: speaker },
};

export type CategoryId = keyof typeof categories;

export interface Product {
  id: string;
  name: string;
  category: CategoryId;
  price: number;
  stock: number;
  image: string;
  gallery: string[];
  description: string;
  specs: Array<[string, string]>;
  active: boolean;
  version: number;
}

export function productImage(image: string) {
  return Object.hasOwn(productImages, image) ? productImages[image as keyof typeof productImages].src : image;
}

export function normalizeSearch(value: string) {
  return value.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd').trim();
}
