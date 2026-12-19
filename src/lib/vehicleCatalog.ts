import type { InspectionCheckKey } from '../types/portal.ts';

export interface VehicleModelOption {
  ar: string;
  en: string;
}

export interface VehicleMakeOption {
  id: string;
  ar: string;
  en: string;
  models: VehicleModelOption[];
}

export interface VehicleColorOption {
  ar: string;
  en: string;
  hex: string;
}

export interface CheckPresetOption {
  id: string;
  ar: string;
  en: string;
}

export const MIN_VEHICLE_YEAR = 2012;

export function getVehicleYears(): number[] {
  const maxYear = new Date().getFullYear() + 1;
  const years: number[] = [];
  for (let y = maxYear; y >= MIN_VEHICLE_YEAR; y -= 1) {
    years.push(y);
  }
  return years;
}

export const VEHICLE_COLORS: VehicleColorOption[] = [
  { ar: 'فضي', en: 'Silver', hex: '#C0C5CE' },
  { ar: 'أبيض', en: 'White', hex: '#FFFFFF' },
  { ar: 'أبيض لؤلؤي', en: 'Pearl White', hex: '#F4F3EE' },
  { ar: 'أسود', en: 'Black', hex: '#14171A' },
  { ar: 'رمادي غامق / فيراني', en: 'Dark Grey', hex: '#4B5563' },
  { ar: 'رمادي فاتح / تيتانيوم', en: 'Light Grey', hex: '#9CA3AF' },
  { ar: 'كحلي', en: 'Navy Blue', hex: '#1E3A5F' },
  { ar: 'أزرق / سماوي', en: 'Blue', hex: '#2563EB' },
  { ar: 'أحمر', en: 'Red', hex: '#DC2626' },
  { ar: 'نبيتي', en: 'Burgundy', hex: '#7F1D1D' },
  { ar: 'ذهبي / شامبين', en: 'Gold / Champagne', hex: '#D4AF37' },
  { ar: 'بيج', en: 'Beige', hex: '#D6C7A9' },
  { ar: 'بني', en: 'Brown', hex: '#6B4423' },
  { ar: 'برونزي', en: 'Bronze', hex: '#8C6239' },
  { ar: 'أخضر', en: 'Green', hex: '#15803D' },
  { ar: 'بترولي / تركواز', en: 'Petrol / Teal', hex: '#0F766E' },
  { ar: 'برتقالي', en: 'Orange', hex: '#EA580C' },
  { ar: 'أصفر', en: 'Yellow', hex: '#EAB308' },
  { ar: 'بنفسجي', en: 'Purple', hex: '#7E22CE' },
  { ar: 'مطفي / فحمي', en: 'Matte Charcoal', hex: '#27272A' },
];

export const VEHICLE_MAKES: VehicleMakeOption[] = [
  {
    id: 'hyundai',
    ar: 'هيونداي',
    en: 'Hyundai',
    models: [
      { ar: 'إلنترا CN7', en: 'Elantra CN7' },
      { ar: 'إلنترا AD', en: 'Elantra AD' },
      { ar: 'إلنترا HD', en: 'Elantra HD' },
      { ar: 'إلنترا MD', en: 'Elantra MD' },
      { ar: 'أكسنت RB', en: 'Accent RB' },
      { ar: 'أكسنت HCI', en: 'Accent HCI' },
      { ar: 'توسان', en: 'Tucson' },
      { ar: 'بايون', en: 'Bayon' },
      { ar: 'كريتا', en: 'Creta' },
      { ar: 'i10 / جراند i10', en: 'i10 / Grand i10' },
      { ar: 'سوناتا', en: 'Sonata' },
    ],
  },
  {
    id: 'nissan',
    ar: 'نيسان',
    en: 'Nissan',
    models: [
      { ar: 'صني', en: 'Sunny' },
      { ar: 'سنترا', en: 'Sentra' },
      { ar: 'قشقاي', en: 'Qashqai' },
      { ar: 'جوك', en: 'Juke' },
      { ar: 'إكس تريل', en: 'X-Trail' },
      { ar: 'تيدا', en: 'Tiida' },
    ],
  },
  {
    id: 'toyota',
    ar: 'تويوتا',
    en: 'Toyota',
    models: [
      { ar: 'كورولا', en: 'Corolla' },
      { ar: 'ياريس', en: 'Yaris' },
      { ar: 'روميون', en: 'Rumion' },
      { ar: 'بيلتا', en: 'Belta' },
      { ar: 'فورتشنر', en: 'Fortuner' },
      { ar: 'راف 4', en: 'RAV4' },
      { ar: 'سي إتش آر', en: 'C-HR' },
      { ar: 'هايس', en: 'HiAce' },
      { ar: 'كامري', en: 'Camry' },
    ],
  },
  {
    id: 'kia',
    ar: 'كيا',
    en: 'Kia',
    models: [
      { ar: 'سيراتو', en: 'Cerato' },
      { ar: 'جراند سيراتو', en: 'Grand Cerato' },
      { ar: 'بيجاس', en: 'Pegas' },
      { ar: 'ريو', en: 'Rio' },
      { ar: 'سبورتاج', en: 'Sportage' },
      { ar: 'إكسيد', en: 'XCeed' },
      { ar: 'بيكانتو', en: 'Picanto' },
      { ar: 'سورينتو', en: 'Sorento' },
      { ar: 'كارينز', en: 'Carens' },
    ],
  },
  {
    id: 'chevrolet',
    ar: 'شيفروليه',
    en: 'Chevrolet',
    models: [
      { ar: 'أوبترا', en: 'Optra' },
      { ar: 'أفيو', en: 'Aveo' },
      { ar: 'لانوس', en: 'Lanos' },
      { ar: 'كروز', en: 'Cruze' },
      { ar: 'كابتيفا', en: 'Captiva' },
      { ar: 'إكوينوكس', en: 'Equinox' },
      { ar: 'N300', en: 'N300' },
    ],
  },
  {
    id: 'renault',
    ar: 'رينو',
    en: 'Renault',
    models: [
      { ar: 'لوجان', en: 'Logan' },
      { ar: 'سانديرو', en: 'Sandero' },
      { ar: 'ستيب واي', en: 'Stepway' },
      { ar: 'ميجان', en: 'Megane' },
      { ar: 'داستر', en: 'Duster' },
      { ar: 'كادجار', en: 'Kadjar' },
      { ar: 'أوسترال', en: 'Austral' },
      { ar: 'تاليانت', en: 'Taliant' },
    ],
  },
  {
    id: 'mg',
    ar: 'إم جي',
    en: 'MG',
    models: [
      { ar: 'MG 5', en: 'MG 5' },
      { ar: 'MG 6', en: 'MG 6' },
      { ar: 'MG ZS', en: 'MG ZS' },
      { ar: 'MG HS', en: 'MG HS' },
      { ar: 'MG RX5', en: 'MG RX5' },
      { ar: 'MG One', en: 'MG One' },
    ],
  },
  {
    id: 'chery',
    ar: 'شيري',
    en: 'Chery',
    models: [
      { ar: 'أريزو 5', en: 'Arrizo 5' },
      { ar: 'أريزو 6', en: 'Arrizo 6' },
      { ar: 'تيجو 3', en: 'Tiggo 3' },
      { ar: 'تيجو 4 برو', en: 'Tiggo 4 Pro' },
      { ar: 'تيجو 7', en: 'Tiggo 7' },
      { ar: 'تيجو 7 برو', en: 'Tiggo 7 Pro' },
      { ar: 'تيجو 8', en: 'Tiggo 8' },
      { ar: 'إنفي', en: 'Envy' },
    ],
  },
  {
    id: 'byd',
    ar: 'بي واي دي',
    en: 'BYD',
    models: [
      { ar: 'F3', en: 'F3' },
      { ar: 'L3', en: 'L3' },
      { ar: 'S5', en: 'S5' },
      { ar: 'دولفين', en: 'Dolphin' },
      { ar: 'أتو 3', en: 'Atto 3' },
      { ar: 'سونج بلس', en: 'Song Plus' },
    ],
  },
  {
    id: 'mitsubishi',
    ar: 'ميتسوبيشي',
    en: 'Mitsubishi',
    models: [
      { ar: 'لانسر شارك', en: 'Lancer Shark' },
      { ar: 'لانسر EX', en: 'Lancer EX' },
      { ar: 'أتراج', en: 'Attrage' },
      { ar: 'ميراج', en: 'Mirage' },
      { ar: 'إكليبس كروس', en: 'Eclipse Cross' },
      { ar: 'إكسباندر', en: 'Xpander' },
    ],
  },
  {
    id: 'suzuki',
    ar: 'سوزوكي',
    en: 'Suzuki',
    models: [
      { ar: 'ديزاير', en: 'Dzire' },
      { ar: 'سياز', en: 'Ciaz' },
      { ar: 'سويفت', en: 'Swift' },
      { ar: 'إرتيجا', en: 'Ertiga' },
      { ar: 'ألتو', en: 'Alto' },
      { ar: 'إسبريسو', en: 'S-Presso' },
      { ar: 'بالينو', en: 'Baleno' },
      { ar: 'فيتارا', en: 'Vitara' },
    ],
  },
  {
    id: 'peugeot',
    ar: 'بيجو',
    en: 'Peugeot',
    models: [
      { ar: '301', en: '301' },
      { ar: '3008', en: '3008' },
      { ar: '2008', en: '2008' },
      { ar: '5008', en: '5008' },
      { ar: '508', en: '508' },
      { ar: '408', en: '408' },
    ],
  },
  {
    id: 'citroen',
    ar: 'ستروين',
    en: 'Citroen',
    models: [
      { ar: 'سي إليزيه', en: 'C-Elysee' },
      { ar: 'C3', en: 'C3' },
      { ar: 'C4', en: 'C4' },
      { ar: 'C5 إيركروس', en: 'C5 Aircross' },
    ],
  },
  {
    id: 'fiat',
    ar: 'فيات',
    en: 'Fiat',
    models: [
      { ar: 'تيبو', en: 'Tipo' },
      { ar: 'بونتو', en: 'Punto' },
      { ar: 'لينيا', en: 'Linea' },
      { ar: '500X', en: '500X' },
    ],
  },
  {
    id: 'opel',
    ar: 'أوبل',
    en: 'Opel',
    models: [
      { ar: 'أسترا', en: 'Astra' },
      { ar: 'كورسا', en: 'Corsa' },
      { ar: 'إنسينيا', en: 'Insignia' },
      { ar: 'كروس لاند', en: 'Crossland' },
      { ar: 'جراند لاند', en: 'Grandland' },
      { ar: 'موكا', en: 'Mokka' },
    ],
  },
  {
    id: 'skoda',
    ar: 'سكودا',
    en: 'Skoda',
    models: [
      { ar: 'أوكتافيا A7', en: 'Octavia A7' },
      { ar: 'أوكتافيا A8', en: 'Octavia A8' },
      { ar: 'رابيد', en: 'Rapid' },
      { ar: 'سكالا', en: 'Scala' },
      { ar: 'كودياك', en: 'Kodiaq' },
      { ar: 'كاروك', en: 'Karoq' },
      { ar: 'سوبيرب', en: 'Superb' },
    ],
  },
  {
    id: 'vw',
    ar: 'فولكس فاجن',
    en: 'Volkswagen',
    models: [
      { ar: 'جيتا', en: 'Jetta' },
      { ar: 'باسات', en: 'Passat' },
      { ar: 'جولف', en: 'Golf' },
      { ar: 'تيجوان', en: 'Tiguan' },
      { ar: 'تي روك', en: 'T-Roc' },
      { ar: 'بولو', en: 'Polo' },
    ],
  },
  {
    id: 'seat',
    ar: 'سيات',
    en: 'Seat',
    models: [
      { ar: 'إبيزا', en: 'Ibiza' },
      { ar: 'توليدو', en: 'Toledo' },
      { ar: 'ليون', en: 'Leon' },
      { ar: 'أتيكا', en: 'Ateca' },
      { ar: 'تاراكو', en: 'Tarraco' },
      { ar: 'أرونا', en: 'Arona' },
    ],
  },
  {
    id: 'mercedes',
    ar: 'مرسيدس بنز',
    en: 'Mercedes-Benz',
    models: [
      { ar: 'C180 / C200', en: 'C-Class' },
      { ar: 'E200 / E300', en: 'E-Class' },
      { ar: 'CLA 180 / 200', en: 'CLA' },
      { ar: 'A180 / A200', en: 'A-Class' },
      { ar: 'GLA / GLC', en: 'GLA / GLC' },
      { ar: 'V-Class', en: 'V-Class' },
    ],
  },
  {
    id: 'bmw',
    ar: 'بي إم دبليو',
    en: 'BMW',
    models: [
      { ar: '318i / 320i', en: '3 Series' },
      { ar: '520i / 530i', en: '5 Series' },
      { ar: 'X1', en: 'X1' },
      { ar: 'X3', en: 'X3' },
      { ar: 'X5', en: 'X5' },
      { ar: '118i / 218i', en: '1 / 2 Series' },
    ],
  },
  {
    id: 'audi',
    ar: 'أودي',
    en: 'Audi',
    models: [
      { ar: 'A3', en: 'A3' },
      { ar: 'A4', en: 'A4' },
      { ar: 'A5', en: 'A5' },
      { ar: 'Q2', en: 'Q2' },
      { ar: 'Q3', en: 'Q3' },
      { ar: 'Q7', en: 'Q7' },
    ],
  },
  {
    id: 'volvo',
    ar: 'فولفو',
    en: 'Volvo',
    models: [
      { ar: 'XC40', en: 'XC40' },
      { ar: 'XC60', en: 'XC60' },
      { ar: 'XC90', en: 'XC90' },
      { ar: 'S60', en: 'S60' },
    ],
  },
  {
    id: 'honda',
    ar: 'هوندا',
    en: 'Honda',
    models: [
      { ar: 'سيفيك', en: 'Civic' },
      { ar: 'أكورد', en: 'Accord' },
      { ar: 'CR-V', en: 'CR-V' },
      { ar: 'HR-V', en: 'HR-V' },
      { ar: 'سيتي', en: 'City' },
    ],
  },
  {
    id: 'mazda',
    ar: 'مازدا',
    en: 'Mazda',
    models: [
      { ar: 'مازدا 3', en: 'Mazda 3' },
      { ar: 'مازدا 6', en: 'Mazda 6' },
      { ar: 'CX-3', en: 'CX-3' },
      { ar: 'CX-5', en: 'CX-5' },
    ],
  },
  {
    id: 'subaru',
    ar: 'سوبارو',
    en: 'Subaru',
    models: [
      { ar: 'XV', en: 'XV' },
      { ar: 'إمبريزا', en: 'Impreza' },
      { ar: 'فورستر', en: 'Forester' },
    ],
  },
  {
    id: 'ford',
    ar: 'فورد',
    en: 'Ford',
    models: [
      { ar: 'فوكاس', en: 'Focus' },
      { ar: 'فييستا', en: 'Fiesta' },
      { ar: 'كوجا', en: 'Kuga' },
      { ar: 'إيكو سبورت', en: 'EcoSport' },
      { ar: 'فيوجن', en: 'Fusion' },
    ],
  },
  {
    id: 'jeep',
    ar: 'جيب',
    en: 'Jeep',
    models: [
      { ar: 'رينيجيد', en: 'Renegade' },
      { ar: 'كومباس', en: 'Compass' },
      { ar: 'جراند شيروكي', en: 'Grand Cherokee' },
      { ar: 'رانجلر', en: 'Wrangler' },
    ],
  },
  {
    id: 'geely',
    ar: 'جيلي',
    en: 'Geely',
    models: [
      { ar: 'إمجراند 7', en: 'Emgrand 7' },
      { ar: 'إمجراند X7', en: 'Emgrand X7' },
      { ar: 'كول راي', en: 'Coolray' },
      { ar: 'أوكافانجو', en: 'Okavango' },
      { ar: 'GX3 برو', en: 'GX3 Pro' },
    ],
  },
  {
    id: 'changan',
    ar: 'شانجان',
    en: 'Changan',
    models: [
      { ar: 'ألسفن', en: 'Alsvin' },
      { ar: 'إيدو بلس', en: 'Eado Plus' },
      { ar: 'CS35 بلس', en: 'CS35 Plus' },
      { ar: 'CS55 بلس', en: 'CS55 Plus' },
      { ar: 'UNI-T', en: 'UNI-T' },
    ],
  },
  {
    id: 'haval',
    ar: 'هافال',
    en: 'Haval',
    models: [
      { ar: 'جوليون', en: 'Jolion' },
      { ar: 'H6', en: 'H6' },
      { ar: 'دارجو', en: 'Dargo' },
    ],
  },
  {
    id: 'jetour',
    ar: 'جيتور',
    en: 'Jetour',
    models: [
      { ar: 'X70', en: 'X70' },
      { ar: 'X70 بلس', en: 'X70 Plus' },
      { ar: 'X90 بلس', en: 'X90 Plus' },
      { ar: 'داشينج', en: 'Dashing' },
    ],
  },
  {
    id: 'baic',
    ar: 'بايك',
    en: 'BAIC',
    models: [
      { ar: 'U5 بلس', en: 'U5 Plus' },
      { ar: 'X3', en: 'X3' },
      { ar: 'X55', en: 'X55' },
      { ar: 'X7', en: 'X7' },
    ],
  },
  {
    id: 'jac',
    ar: 'جاك',
    en: 'JAC',
    models: [
      { ar: 'J7', en: 'J7' },
      { ar: 'JS3', en: 'JS3' },
      { ar: 'JS4', en: 'JS4' },
      { ar: 'S3', en: 'S3' },
      { ar: 'S4', en: 'S4' },
    ],
  },
  {
    id: 'brilliance',
    ar: 'بريليانس',
    en: 'Brilliance',
    models: [
      { ar: 'V3', en: 'V3' },
      { ar: 'V5', en: 'V5' },
      { ar: 'V6', en: 'V6' },
      { ar: 'H530', en: 'H530' },
      { ar: 'FRV', en: 'FRV' },
    ],
  },
  {
    id: 'speranza',
    ar: 'اسبيرانزا',
    en: 'Speranza',
    models: [
      { ar: 'تيجو', en: 'Tiggo' },
      { ar: 'A516', en: 'A516' },
      { ar: 'A620', en: 'A620' },
      { ar: 'M11', en: 'M11' },
    ],
  },
  {
    id: 'zotye',
    ar: 'زوتي',
    en: 'Zotye',
    models: [
      { ar: 'T600', en: 'T600' },
      { ar: 'Z300', en: 'Z300' },
      { ar: 'SR7', en: 'SR7' },
    ],
  },
  {
    id: 'proton',
    ar: 'بروتون',
    en: 'Proton',
    models: [
      { ar: 'ساجا', en: 'Saga' },
      { ar: 'إكسورا', en: 'Exora' },
      { ar: 'بيرسونا', en: 'Persona' },
    ],
  },
  {
    id: 'lada',
    ar: 'لادا',
    en: 'Lada',
    models: [
      { ar: 'جرانتا', en: 'Granta' },
      { ar: 'لارجوس', en: 'Largus' },
      { ar: 'فيستا', en: 'Vesta' },
    ],
  },
  {
    id: 'soueast',
    ar: 'ساوايست',
    en: 'Soueast',
    models: [
      { ar: 'DX3', en: 'DX3' },
      { ar: 'DX5', en: 'DX5' },
      { ar: 'DX7', en: 'DX7' },
      { ar: 'A5', en: 'A5' },
    ],
  },
  {
    id: 'dongfeng',
    ar: 'دونج فينج',
    en: 'Dongfeng',
    models: [
      { ar: 'أولوس E70', en: 'Aeolus E70' },
      { ar: 'أولوس A30', en: 'Aeolus A30' },
      { ar: 'شاين', en: 'Shine' },
      { ar: 'H30 كروس', en: 'H30 Cross' },
    ],
  },
  {
    id: 'kaiyi',
    ar: 'كايي',
    en: 'Kaiyi',
    models: [
      { ar: 'X3', en: 'X3' },
      { ar: 'X3 برو', en: 'X3 Pro' },
      { ar: 'X7', en: 'X7' },
    ],
  },
  {
    id: 'ssangyong',
    ar: 'سانج يونج',
    en: 'SsangYong',
    models: [
      { ar: 'تيفولي', en: 'Tivoli' },
      { ar: 'XLV', en: 'XLV' },
      { ar: 'توريس', en: 'Torres' },
    ],
  },
  {
    id: 'dacia',
    ar: 'داسيا',
    en: 'Dacia',
    models: [
      { ar: 'لوجان', en: 'Logan' },
      { ar: 'سانديرو', en: 'Sandero' },
      { ar: 'داستر', en: 'Duster' },
    ],
  },
  {
    id: 'daihatsu',
    ar: 'دايهاتسو',
    en: 'Daihatsu',
    models: [
      { ar: 'تيريوس', en: 'Terios' },
      { ar: 'سيريون', en: 'Sirion' },
      { ar: 'جران ماكس', en: 'Gran Max' },
    ],
  },
  {
    id: 'daewoo',
    ar: 'دايو',
    en: 'Daewoo',
    models: [
      { ar: 'لانوس', en: 'Lanos' },
      { ar: 'نوبيرا', en: 'Nubira' },
      { ar: 'جنترا', en: 'Gentra' },
    ],
  },
  {
    id: 'landrover',
    ar: 'لاند روفر',
    en: 'Land Rover',
    models: [
      { ar: 'رينج روفر إيفوك', en: 'Range Rover Evoque' },
      { ar: 'ديسكفري سبورت', en: 'Discovery Sport' },
      { ar: 'فيلار', en: 'Velar' },
    ],
  },
  {
    id: 'mini',
    ar: 'ميني',
    en: 'MINI',
    models: [
      { ar: 'كوبر', en: 'Cooper' },
      { ar: 'كانتري مان', en: 'Countryman' },
    ],
  },
  {
    id: 'alfaromeo',
    ar: 'ألفا روميو',
    en: 'Alfa Romeo',
    models: [
      { ar: 'جوليا', en: 'Giulia' },
      { ar: 'ستيلفيو', en: 'Stelvio' },
      { ar: 'تونالي', en: 'Tonale' },
    ],
  },
  {
    id: 'cupra',
    ar: 'كوبرا',
    en: 'Cupra',
    models: [
      { ar: 'فورمينتور', en: 'Formentor' },
      { ar: 'ليون', en: 'Leon' },
    ],
  },
  {
    id: 'greatwall',
    ar: 'جريت وول',
    en: 'Great Wall',
    models: [
      { ar: 'وينجل 5', en: 'Wingle 5' },
      { ar: 'باور', en: 'Poer' },
      { ar: 'C30', en: 'C30' },
    ],
  },
];

export const CHECK_PRESET_OPTIONS: Partial<Record<InspectionCheckKey, CheckPresetOption[]>> = {
  engine: [
    { id: 'eng_plugs', ar: 'تم التنبيه بتغيير البوجيهات', en: 'Advised spark plug replacement' },
    { id: 'eng_oil', ar: 'تم التنبيه بتغيير الزيت والفلتر', en: 'Advised oil & filter change' },
    { id: 'eng_belts', ar: 'تم التنبيه بفحص السيور', en: 'Advised belt inspection' },
    { id: 'eng_noise', ar: 'صوت خشن بالمحرك يحتاج مراجعة', en: 'Rough engine sound needs check' },
    { id: 'eng_leak', ar: 'ترشيح زيت خفيف بالمحرك', en: 'Minor engine oil seepage' },
    { id: 'eng_cel', ar: 'لمبة الأعطال (Check Engine) مضاءة', en: 'Check Engine light is on' },
  ],
  cooling: [
    { id: 'cool_topup', ar: 'تم التنبيه بتزويد مياه التبريد', en: 'Advised coolant top-up' },
    { id: 'cool_hoses', ar: 'تم التنبيه بفحص الريداتير والخراطيم', en: 'Advised radiator & hose check' },
    { id: 'cool_fan', ar: 'تم التنبيه بمراجعة المروحة والثرموستات', en: 'Advised cooling fan / thermostat check' },
    { id: 'cool_temp', ar: 'درجة حرارة المحرك تحتاج متابعة', en: 'Engine temperature needs monitoring' },
  ],
  brakes: [
    { id: 'brk_pads', ar: 'تم التنبيه بتغيير تيل الفرامل', en: 'Advised brake pad replacement' },
    { id: 'brk_align', ar: 'تم التنبيه بضبط زوايا وترصيص', en: 'Advised wheel alignment & balancing' },
    { id: 'brk_susp', ar: 'صوت بالعفشة أو المساعدين يحتاج مراجعة', en: 'Suspension / shock absorber noise' },
    { id: 'brk_hand', ar: 'تم التنبيه بشد فرامل اليد', en: 'Advised handbrake adjustment' },
  ],
  tires: [
    { id: 'tir_fr', ar: 'تم التنبيه بتغيير الإطار الأمامي الأيمن', en: 'Advised front-right tire replacement' },
    { id: 'tir_fl', ar: 'تم التنبيه بتغيير الإطار الأمامي الأيسر', en: 'Advised front-left tire replacement' },
    { id: 'tir_rear', ar: 'تم التنبيه بتغيير الإطار الخلفي', en: 'Advised rear tire replacement' },
    { id: 'tir_air', ar: 'تم التنبيه بضبط ضغط الإطارات', en: 'Advised tire pressure adjustment' },
    { id: 'tir_tread', ar: 'نقشة الإطارات متوسطة وتحتاج متابعة', en: 'Moderate tire tread depth' },
  ],
  ac: [
    { id: 'ac_freon', ar: 'تم التنبيه بإعادة شحن الفريون', en: 'Advised A/C refrigerant recharge' },
    { id: 'ac_weak', ar: 'التبريد ضعيف ويحتاج صيانة', en: 'Weak A/C cooling needs service' },
    { id: 'ac_filter', ar: 'تم التنبيه بتغيير فلتر التكييف', en: 'Advised cabin air filter replacement' },
    { id: 'ac_fan', ar: 'مروحة التكييف تحتاج مراجعة', en: 'A/C blower fan needs check' },
  ],
  electric_lights: [
    { id: 'el_ind_l', ar: 'تم التنبيه بتركيب لمبة الإشارة الشمال', en: 'Advised replacing left turn signal bulb' },
    { id: 'el_ind_r', ar: 'تم التنبيه بتركيب لمبة الإشارة اليمين', en: 'Advised replacing right turn signal bulb' },
    { id: 'el_head', ar: 'تم التنبيه بتغيير لمبة الفانوس الأمامي', en: 'Advised replacing headlight bulb' },
    { id: 'el_stop', ar: 'تم التنبيه بإصلاح لمبة الإستوب الخلفية', en: 'Advised fixing rear brake light' },
    { id: 'el_bat', ar: 'تم التنبيه بفحص البطارية والدينامو', en: 'Advised battery & alternator check' },
  ],
  body: [
    { id: 'bdy_scratch', ar: 'خدوش سطحية بالإكصدام أو الأبواب', en: 'Minor surface scratches on bumper/doors' },
    { id: 'bdy_fender', ar: 'حكة بسيطة بالرفرف', en: 'Minor fender scuff' },
    { id: 'bdy_bumper', ar: 'تم التنبيه بتثبيت الإكصدام', en: 'Advised bumper alignment/securing' },
    { id: 'bdy_polish', ar: 'الهيكل يحتاج تلميع خارجي', en: 'Exterior body needs polishing' },
  ],
  cleanliness: [
    { id: 'cln_ext', ar: 'تم التنبيه بغسيل السيارة من الخارج', en: 'Advised exterior car wash' },
    { id: 'cln_int', ar: 'تم التنبيه بتنظيف وتعقيم الصالون', en: 'Advised interior cabin cleaning' },
    { id: 'cln_seats', ar: 'الفرش الداخلي يحتاج تنظيف', en: 'Upholstery needs cleaning' },
    { id: 'cln_odor', ar: 'تم التنبيه بإزالة الروائح وتعطير الصالون', en: 'Advised cabin odor removal' },
  ],
  safety_kit: [
    { id: 'saf_ext', ar: 'تم التنبيه بتوفير أو تجديد طفاية الحريق', en: 'Advised providing/renewing fire extinguisher' },
    { id: 'saf_tri', ar: 'تم التنبيه بتوفير مثلث التحذير', en: 'Advised providing warning triangle' },
    { id: 'saf_spare', ar: 'الإستبن غير موجود أو يحتاج فحص', en: 'Spare tire missing or needs inspection' },
    { id: 'saf_jack', ar: 'الكوريك ومفتاح العجل غير مكتملين', en: 'Jack & lug wrench incomplete' },
  ],
};

export interface CenterServiceOption {
  id: string;
  ar: string;
  en: string;
}

export const CENTER_SERVICE_OPTIONS: CenterServiceOption[] = [
  { id: 'oil_filter', ar: 'تغيير زيت وفلاتر', en: 'Oil & Filter Change' },
  { id: 'alignment', ar: 'ضبط زوايا واتزان', en: 'Wheel Alignment' },
  { id: 'brake_pads', ar: 'تغيير تيل فرامل', en: 'Brake Pads Service' },
  { id: 'ac_recharge', ar: 'شحن فريون وصيانة تكييف', en: 'A/C Recharge & Service' },
  { id: 'full_wash', ar: 'غسيل شامل وتعقيم', en: 'Full Wash & Sanitize' },
  { id: 'tires_balance', ar: 'ترصيص وإصلاح إطارات', en: 'Tire Balance & Repair' },
  { id: 'spark_plugs', ar: 'تغيير بوجيهات', en: 'Spark Plugs Replacement' },
  { id: 'electrical_fix', ar: 'إصلاح كهرباء وإضاءة', en: 'Electrical & Lights Fix' },
];

export function getCenterServiceLabel(idOrText: string, lang: 'ar' | 'en'): string {
  const found = CENTER_SERVICE_OPTIONS.find((item) => item.id === idOrText);
  if (found) return lang === 'en' ? found.en : found.ar;
  return idOrText;
}
