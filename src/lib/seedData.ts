import { getDefaultPermissions } from './permissions.ts';
import type {
  AdvertisingPartner,
  CouponCampaign,
  Partner,
  PartnerBranch,
  PartnerStaff,
  PortalUser,
  VehicleInspection,
} from '../types/portal.ts';

export interface LocalUserRecord extends PortalUser {
  password_digest: string;
}

export interface LocalPreviewStore {
  version: number;
  users: LocalUserRecord[];
  partners: Partner[];
  branches: PartnerBranch[];
  staff: PartnerStaff[];
  inspections: VehicleInspection[];
  advertisingPartners: AdvertisingPartner[];
  couponCampaigns: CouponCampaign[];
}

export const DEMO_ACCOUNTS_INFO = [
  { username: 'sameh', label: 'سامح — المسؤول العام', role: 'super_admin' as const, hint: 'Sameh4B@2026' },
  { username: 'reviewer1', label: 'منى عبد الرحمن — متابعة', role: 'staff_reviewer' as const, hint: 'Review4B@2026' },
  { username: 'mokattam', label: 'ورشة المقطم لصيانة السيارات', role: 'field_partner' as const, hint: 'Partner@2026' },
  { username: 'perfectwash', label: 'مغسلة بيرفكت', role: 'field_partner' as const, hint: 'Partner@2026' },
];

export async function digestPassword(password: string, salt: string): Promise<string> {
  const input = `4b-portal:${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const bytes = Array.from(new Uint8Array(hashBuffer));
    return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 5381;
  for (let i = 0; i < input.length; i += 1) {
    h = ((h << 5) + h) ^ input.charCodeAt(i);
  }
  return (h >>> 0).toString(16);
}

export async function createInitialLocalStore(): Promise<LocalPreviewStore> {
  const now = new Date().toISOString();
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const partners: Partner[] = [
    {
      id: '11111111-1111-4111-8111-111111111101',
      partner_code: 'PRT-CAI-001',
      name_ar: 'ورشة المقطم لصيانة السيارات',
      name_en: 'Al-Mokattam Auto Service',
      category: 'مراكز صيانة',
      tier: 'ذهبي',
      status: 'نشط',
      contract_start_date: '2026-01-15',
      contract_end_date: '2027-01-14',
      agreement_summary:
        'فحص فني شامل لسيارات كباتن 4B قبل التفعيل + خصم 15% على الصيانة الدورية للكباتن المعتمدين.',
      owner_name: 'م. طارق الشناوي',
      owner_phone: '01012345678',
      owner_email: 'tariq@mokattam-auto.example',
      ops_contact_name: 'أحمد فتحي',
      ops_contact_phone: '01098765432',
      finance_contact_name: 'محمد عبد العزيز',
      finance_contact_phone: '01234567890',
      commercial_registration: '482910',
      tax_card_number: '512-849-203',
      services_offered:
        'فحص ميكانيكا وعفشة، تغيير زيت وفلاتر، فحص إطارات ومكابح، كهرباء وتكييف',
      working_hours: 'يومياً 9:00 ص – 9:00 م',
      internal_account_manager: 'سامح',
      inspections_count: 1,
      created_at: yesterday,
      updated_at: yesterday,
    },
    {
      id: '11111111-1111-4111-8111-111111111102',
      partner_code: 'PRT-CAI-002',
      name_ar: 'مغسلة بيرفكت',
      name_en: 'Perfect Car Wash',
      category: 'مغاسل وورش',
      tier: 'فضي',
      status: 'نشط',
      contract_start_date: '2026-03-01',
      contract_end_date: '2027-02-28',
      agreement_summary:
        'فحص نظافة الصالون والهيكل الخارجي ومستلزمات السلامة + باقات غسيل شهرية لكباتن 4B.',
      owner_name: 'كريم المنشاوي',
      owner_phone: '01123456789',
      owner_email: 'karim@perfectwash.example',
      ops_contact_name: 'محمود صابر',
      ops_contact_phone: '01187654321',
      finance_contact_name: 'نهى إبراهيم',
      finance_contact_phone: '01512345678',
      commercial_registration: '591204',
      tax_card_number: '604-312-998',
      services_offered:
        'غسيل بخار وتلميع داخلي، تعقيم صالون، فحص مبدئي للهيكل والنظافة العامة',
      working_hours: 'يومياً 10:00 ص – 11:00 م',
      internal_account_manager: 'منى عبد الرحمن',
      inspections_count: 1,
      created_at: yesterday,
      updated_at: yesterday,
    },
  ];

  const branches: PartnerBranch[] = [
    {
      id: '22222222-2222-4222-8222-222222222201',
      partner_id: partners[0].id,
      branch_code: 'BR-MKT-01',
      branch_name: 'فرع الهضبة الوسطى',
      governorate: 'القاهرة',
      area: 'المقطم',
      address: 'شارع الجامعة الحديثة، قطعة 42، الهضبة الوسطى',
      working_hours: '9:00 ص – 9:00 م',
      manager_name: 'أحمد فتحي',
      phone: '01098765432',
      daily_capacity: 25,
      is_active: true,
      created_at: yesterday,
      updated_at: yesterday,
    },
    {
      id: '22222222-2222-4222-8222-222222222202',
      partner_id: partners[0].id,
      branch_code: 'BR-MKT-02',
      branch_name: 'فرع مدينة نصر',
      governorate: 'القاهرة',
      area: 'مدينة نصر',
      address: 'شارع مصطفى النحاس، بجوار محطة بنزين شل',
      working_hours: '10:00 ص – 10:00 م',
      manager_name: 'ياسر كمال',
      phone: '01044556677',
      daily_capacity: 18,
      is_active: true,
      created_at: yesterday,
      updated_at: yesterday,
    },
    {
      id: '22222222-2222-4222-8222-222222222203',
      partner_id: partners[1].id,
      branch_code: 'BR-PRF-01',
      branch_name: 'فرع المعادي',
      governorate: 'القاهرة',
      area: 'المعادي',
      address: 'شارع النصر، المعادي الجديدة، أمام كارفور سيتي سنتر',
      working_hours: '10:00 ص – 11:00 م',
      manager_name: 'محمود صابر',
      phone: '01187654321',
      daily_capacity: 30,
      is_active: true,
      created_at: yesterday,
      updated_at: yesterday,
    },
  ];

  const staff: PartnerStaff[] = [
    {
      id: '55555555-5555-4555-8555-555555555501',
      partner_id: partners[0].id,
      branch_id: branches[0].id,
      full_name: 'حسن السيد',
      job_title: 'فني فحص ميكانيكا',
      phone: '01033445566',
      is_active: true,
      created_at: yesterday,
      updated_at: yesterday,
    },
    {
      id: '55555555-5555-4555-8555-555555555502',
      partner_id: partners[0].id,
      branch_id: branches[1].id,
      full_name: 'رامي توفيق',
      job_title: 'مهندس استقبال',
      phone: '01055667788',
      is_active: true,
      created_at: yesterday,
      updated_at: yesterday,
    },
    {
      id: '55555555-5555-4555-8555-555555555503',
      partner_id: partners[1].id,
      branch_id: branches[2].id,
      full_name: 'وليد رمضان',
      job_title: 'مشرف جودة ونظافة',
      phone: '01144332211',
      is_active: true,
      created_at: yesterday,
      updated_at: yesterday,
    },
  ];

  const users: LocalUserRecord[] = [
    {
      id: '33333333-3333-4333-8333-333333333301',
      username: 'sameh',
      display_name: 'سامح — المسؤول العام',
      role: 'super_admin',
      password_digest: await digestPassword('Sameh4B@2026', 'sameh'),
      phone: '01000000001',
      email: 'sameh@4b-egypt.example',
      linked_partner_id: null,
      linked_partner_code: null,
      is_active: true,
      must_change_password: false,
      last_login_at: now,
      created_at: yesterday,
      updated_at: now,
    },
    {
      id: '33333333-3333-4333-8333-333333333302',
      username: 'reviewer1',
      display_name: 'منى عبد الرحمن',
      role: 'staff_reviewer',
      password_digest: await digestPassword('Review4B@2026', 'reviewer1'),
      phone: '01000000002',
      email: 'mona@4b-egypt.example',
      linked_partner_id: null,
      linked_partner_code: null,
      is_active: true,
      must_change_password: false,
      permissions: {
        ...getDefaultPermissions('staff_reviewer'),
        can_final_approve: false,
        can_reject_inspections: false,
      },
      last_login_at: null,
      created_at: yesterday,
      updated_at: yesterday,
    },
    {
      id: '33333333-3333-4333-8333-333333333303',
      username: 'reviewer2',
      display_name: 'خالد الدسوقي',
      role: 'staff_reviewer',
      password_digest: await digestPassword('Review4B@2026', 'reviewer2'),
      phone: '01000000003',
      email: 'khaled@4b-egypt.example',
      linked_partner_id: null,
      linked_partner_code: null,
      is_active: true,
      must_change_password: false,
      permissions: getDefaultPermissions('staff_reviewer'),
      last_login_at: null,
      created_at: yesterday,
      updated_at: yesterday,
    },
    {
      id: '33333333-3333-4333-8333-333333333304',
      username: 'mokattam',
      display_name: 'ورشة المقطم لصيانة السيارات',
      role: 'field_partner',
      password_digest: await digestPassword('Partner@2026', 'mokattam'),
      phone: '01012345678',
      email: 'tariq@mokattam-auto.example',
      linked_partner_id: partners[0].id,
      linked_partner_code: partners[0].partner_code,
      is_active: true,
      must_change_password: true,
      last_login_at: null,
      created_at: yesterday,
      updated_at: yesterday,
    },
    {
      id: '33333333-3333-4333-8333-333333333305',
      username: 'perfectwash',
      display_name: 'مغسلة بيرفكت',
      role: 'field_partner',
      password_digest: await digestPassword('Partner@2026', 'perfectwash'),
      phone: '01123456789',
      email: 'karim@perfectwash.example',
      linked_partner_id: partners[1].id,
      linked_partner_code: partners[1].partner_code,
      is_active: true,
      must_change_password: true,
      last_login_at: null,
      created_at: yesterday,
      updated_at: yesterday,
    },
  ];

  const inspections: VehicleInspection[] = [
    {
      id: '44444444-4444-4444-8444-444444444401',
      inspection_code: 'INSP-202612-0001',
      partner_id: partners[0].id,
      branch_id: branches[0].id,
      submitted_by_user_id: users[3].id,
      submitted_by_name: users[3].display_name,
      captain_name: 'إسلام محمود عبد الله',
      captain_phone: '01022334455',
      captain_national_id: '29405120102345',
      plate_number: 'ق ب ر 4821',
      vehicle_make: 'هيونداي',
      vehicle_model: 'إلنترا CN7',
      vehicle_year: 2023,
      vehicle_color: 'فضي',
      odometer_km: 42500,
      vehicle_category: 'سيدان مميز VIP',
      checks: [
        { key: 'engine', label: 'المحرك ودورة التبريد', status: 'pass', note: '' },
        { key: 'brakes', label: 'المكابح والإطارات والعفشة', status: 'pass', note: '' },
        { key: 'ac_electric', label: 'التكييف والكهرباء والإضاءة', status: 'pass', note: '' },
        { key: 'body_clean', label: 'الهيكل والنظافة العامة', status: 'pass', note: '' },
        { key: 'safety_kit', label: 'طفاية الحريق والمثلث والإستبن', status: 'pass', note: '' },
      ],
      photos: [],
      verdict: 'fit',
      technician_notes: 'المركبة بحالة ممتازة وجاهزة للتشغيل الفوري على تطبيق 4B.',
      admin_review_status: 'approved',
      admin_review_note: 'تمت المراجعة والاعتماد للتفعيل ضمن فئة VIP.',
      reviewed_by: 'سامح — المسؤول العام',
      reviewed_at: yesterday,
      created_at: yesterday,
      updated_at: yesterday,
    },
    {
      id: '44444444-4444-4444-8444-444444444402',
      inspection_code: 'INSP-202612-0002',
      partner_id: partners[1].id,
      branch_id: branches[2].id,
      submitted_by_user_id: users[4].id,
      submitted_by_name: users[4].display_name,
      captain_name: 'عمرو حسن سيد',
      captain_phone: '01166778899',
      captain_national_id: null,
      plate_number: 'أ س ط 7319',
      vehicle_make: 'نيسان',
      vehicle_model: 'صني',
      vehicle_year: 2021,
      vehicle_color: 'أبيض',
      odometer_km: 86200,
      vehicle_category: 'سيدان اقتصادي',
      checks: [
        { key: 'engine', label: 'المحرك ودورة التبريد', status: 'pass', note: '' },
        {
          key: 'brakes',
          label: 'المكابح والإطارات والعفشة',
          status: 'note',
          note: 'الإطار الأمامي الأيمن يحتاج تبديل قريباً',
        },
        { key: 'ac_electric', label: 'التكييف والكهرباء والإضاءة', status: 'pass', note: '' },
        { key: 'body_clean', label: 'الهيكل والنظافة العامة', status: 'pass', note: '' },
        {
          key: 'safety_kit',
          label: 'طفاية الحريق والمثلث والإستبن',
          status: 'note',
          note: 'طفاية الحريق منتهية الصلاحية',
        },
      ],
      photos: [],
      verdict: 'conditional',
      technician_notes: 'ينصح بتجديد طفاية الحريق ومراجعة الإطار الأمامي الأيمن خلال أسبوعين.',
      admin_review_status: 'pending',
      admin_review_note: null,
      reviewed_by: null,
      reviewed_at: null,
      created_at: now,
      updated_at: now,
    },
  ];

  const advertisingPartners: AdvertisingPartner[] = [
    {
      id: '66666666-6666-4666-8666-666666666601',
      name_ar: 'شركة النيل للإطارات',
      product_or_scale: 'باقات خصم 20% على الإطارات',
      channel_type: 'عروض داخل تطبيق الكابتن',
      proposal_summary: 'كود خصم شهري للكباتن النشطين مقابل ظهور العلامة داخل قسم الشركاء.',
      status_label: 'نشط',
    },
    {
      id: '66666666-6666-4666-8666-666666666602',
      name_ar: 'مجموعة القاهرة لتأمين السيارات',
      product_or_scale: 'تغطية تأمينية مخفضة للأساطيل',
      channel_type: 'ترويج مشترك / SMS',
      proposal_summary: 'باقة تأمين سنوي مخصصة لمركبات 4B المعتمدة.',
      status_label: 'قيد الدراسة',
    },
  ];

  const couponCampaigns: CouponCampaign[] = [
    {
      id: '77777777-7777-4777-8777-777777777701',
      campaign_code: 'CMP-LMB-01',
      sponsor_name: 'أوشن فودز للصناعات الغذائية',
      sponsor_name_en: 'Ocean Foods',
      brand_product: 'لامبادا ويفر',
      campaign_round: 1,
      status: 'active',
      total_deposit: 100000,
      fee_percent: 10,
      fee_amount: 10000,
      net_pool: 90000,
      total_coupons: 1000,
      coupon_value: 90,
      redeemed_coupons: 640,
      start_date: '2026-04-01',
      end_date: '2026-06-30',
      notes: 'كوبونات خصم رحلات داخل عبوات لامبادا الترويجية.',
      created_at: now,
      updated_at: now,
    },
    {
      id: '77777777-7777-4777-8777-777777777702',
      campaign_code: 'CMP-CHP-01',
      sponsor_name: 'شيبسي مصر',
      sponsor_name_en: 'Chipsy Egypt',
      brand_product: 'شيبسي عائلي',
      campaign_round: 1,
      status: 'completed',
      total_deposit: 100000,
      fee_percent: 10,
      fee_amount: 10000,
      net_pool: 90000,
      total_coupons: 1000,
      coupon_value: 90,
      redeemed_coupons: 1000,
      start_date: '2026-01-10',
      end_date: '2026-03-10',
      notes: 'الدورة الأولى مكتملة بالكامل.',
      created_at: yesterday,
      updated_at: yesterday,
    },
    {
      id: '77777777-7777-4777-8777-777777777703',
      campaign_code: 'CMP-CHP-02',
      sponsor_name: 'شيبسي مصر',
      sponsor_name_en: 'Chipsy Egypt',
      brand_product: 'شيبسي الصيف',
      campaign_round: 2,
      status: 'active',
      total_deposit: 150000,
      fee_percent: 10,
      fee_amount: 15000,
      net_pool: 135000,
      total_coupons: 1500,
      coupon_value: 90,
      redeemed_coupons: 410,
      start_date: '2026-04-15',
      end_date: '2026-07-15',
      notes: 'تجديد الدورة الثانية برصيد مضاف.',
      created_at: now,
      updated_at: now,
    },
  ];

  return {
    version: 2,
    users,
    partners,
    branches,
    staff,
    inspections,
    advertisingPartners,
    couponCampaigns,
  };
}
