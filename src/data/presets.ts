import phototypeData from './phototype.json';
import { BackgroundOption, ContainerType, PhotoType } from '../types/PhotoType';

export const PHOTO_TYPES: PhotoType[] = phototypeData.photoTypes;
export const CONTAINER_TYPES: ContainerType[] = phototypeData.containerTypes;

export const DEFAULT_PHOTO_TYPE: PhotoType =
  PHOTO_TYPES.find((item) => item.id === 'inch_1') ?? PHOTO_TYPES[0];

export const DEFAULT_CONTAINER_TYPE: ContainerType =
  CONTAINER_TYPES.find((item) => item.id === '4R') ?? CONTAINER_TYPES[0];

export const BACKGROUND_OPTIONS: BackgroundOption[] = [
  { id: 'white', name: '标准白色', color: '#FFFFFF', description: '身份证、护照、签证等' },
  { id: 'deep-blue', name: '深蓝色', color: '#438EDB', description: '毕业证、工作证、档案' },
  { id: 'light-blue', name: '浅蓝色', color: '#00BFF3', description: '学历证书、社保照片' },
  { id: 'red', name: '正红色', color: '#FF0000', description: '结婚证、保险单、医保卡' },
];

export interface LineColorOption {
  id: string;
  name: string;
  value: string;
}

export const LINE_COLOR_OPTIONS: LineColorOption[] = [
  { id: 'transparent', name: '无分割线', value: 'transparent' },
  { id: 'black', name: '黑色', value: '#000000' },
  { id: 'red', name: '红色', value: '#FF0000' },
  { id: 'blue', name: '蓝色', value: '#0000FF' },
];
