export const EASYPAISA_PAYMENT_NUMBER = '03146171840';
export const BILLING_ADMIN_EMAIL = 'alishbaameen623@gmail.com';

export type PlanId = 'free' | 'starter' | 'business' | 'pro';
export type Language = 'en' | 'ur';
export type PaymentMethod = 'cash' | 'jazzcash' | 'easypaisa' | 'bank_transfer' | 'card';
export type ProductUnit = 'pcs' | 'kg' | 'g' | 'pack' | 'bottle' | 'box' | 'liter' | 'dozen' | 'meter';
export type ExpenseCategory =
  | 'rent'
  | 'electricity'
  | 'salaries'
  | 'supplies'
  | 'transport'
  | 'marketing'
  | 'maintenance'
  | 'internet'
  | 'other';

export interface PlanConfig {
  id: PlanId;
  name: string;
  nameUr: string;
  audience: string;
  audienceUr: string;
  monthlyPricePkr: number;
  maxProducts: number;
  maxMonthlySales: number;
  maxAiQueriesPerMonth: number;
  exportReports: boolean;
  canSendBills: boolean;
  canMakeCustomBills: boolean;
  customBillBranding: boolean;
  multiShopLimit: number;
  features: string[];
  featuresUr: string[];
}

export const PLANS: Record<PlanId, PlanConfig> = {
  free: {
    id: 'free',
    name: 'Free',
    nameUr: 'فری پلان',
    audience: 'For new corner shops testing digital billing',
    audienceUr: 'نئی دکانوں کے لیے ڈیجیٹل بلنگ کی شروعات',
    monthlyPricePkr: 0,
    maxProducts: 50,
    maxMonthlySales: 60,
    maxAiQueriesPerMonth: 5,
    exportReports: false,
    canSendBills: false,
    canMakeCustomBills: false,
    customBillBranding: false,
    multiShopLimit: 1,
    features: [
      'Up to 50 inventory products (2× doubled)',
      '60 POS invoices per month',
      '5 Gemini AI insights per month',
      'Basic daily sales, expense & print receipts',
      '1 shop workspace',
    ],
    featuresUr: [
      'زیادہ سے زیادہ 50 مصنوعات (دگنا اسٹاک)',
      'ماہانہ 60 پی او ایس بل',
      'ماہانہ 5 اے آئی سوالات',
      'بنیادی روزانہ فروخت، اخراجات اور پرنٹ رسید',
      '1 دکان اکاؤنٹ',
    ],
  },
  starter: {
    id: 'starter',
    name: 'Starter',
    nameUr: 'اسٹارٹر پلان',
    audience: 'For growing kiryana, mobile & retail shops',
    audienceUr: 'بڑھتی ہوئی کریانہ اور ریٹیل دکانوں کے لیے',
    monthlyPricePkr: 1500,
    maxProducts: 250,
    maxMonthlySales: 600,
    maxAiQueriesPerMonth: 40,
    exportReports: true,
    canSendBills: true,
    canMakeCustomBills: true,
    customBillBranding: false,
    multiShopLimit: 2,
    features: [
      'Up to 250 inventory products',
      '600 POS invoices per month',
      '40 Gemini AI insights per month',
      'Custom Bill Maker & Quotations',
      'Send bills via WhatsApp, SMS & Email',
      'CSV report exports & printable receipts',
      'Up to 2 shop workspaces',
    ],
    featuresUr: [
      'زیادہ سے زیادہ 250 مصنوعات',
      'ماہانہ 600 پی او ایس بل',
      'ماہانہ 40 اے آئی سوالات',
      'کسٹم بل میکر اور کوٹیشنز',
      'واٹس ایپ، ایس ایم ایس اور ای میل سے بل بھیجیں',
      'رپورٹس کی سی ایس وی ڈاؤن لوڈ سہولت',
      '2 دکان اکاؤنٹس',
    ],
  },
  business: {
    id: 'business',
    name: 'Business',
    nameUr: 'بزنس پلان',
    audience: 'For busy marts, pharmacies & wholesalers',
    audienceUr: 'مصروف مارٹس، فارمیسی اور ہول سیلرز کے لیے',
    monthlyPricePkr: 3500,
    maxProducts: 1500,
    maxMonthlySales: 3000,
    maxAiQueriesPerMonth: 150,
    exportReports: true,
    canSendBills: true,
    canMakeCustomBills: true,
    customBillBranding: true,
    multiShopLimit: 5,
    features: [
      'Up to 1,500 inventory products',
      '3,000 POS invoices per month',
      '150 Gemini AI insights per month',
      'Branded Bill Maker with custom footer notes',
      'Direct WhatsApp, SMS, Email & Download bills',
      'Monthly profit comparisons & CSV exports',
      'Up to 5 shop workspaces',
    ],
    featuresUr: [
      'زیادہ سے زیادہ 1,500 مصنوعات',
      'ماہانہ 3,000 پی او ایس بل',
      'ماہانہ 150 اے آئی سوالات',
      'برانڈڈ بل میکر اور کسٹم نوٹس',
      'واٹس ایپ، ایس ایم ایس اور ای میل سے بل بھیجیں',
      'ماہانہ منافع کا موازنہ اور رپورٹس',
      '5 دکان اکاؤنٹس',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    nameUr: 'پرو پلان',
    audience: 'For multi-branch retail chains & distributors',
    audienceUr: 'متعدد برانچز اور ڈسٹری بیوٹرز کے لیے',
    monthlyPricePkr: 7500,
    maxProducts: 10000,
    maxMonthlySales: 25000,
    maxAiQueriesPerMonth: 1000,
    exportReports: true,
    canSendBills: true,
    canMakeCustomBills: true,
    customBillBranding: true,
    multiShopLimit: 15,
    features: [
      'Up to 10,000 inventory products',
      '25,000 POS invoices per month',
      '1,000 Gemini AI insights per month',
      'Full Branded Bill Maker & customer sharing',
      'Unlimited WhatsApp, SMS, Email & Copy bills',
      'Priority reports & full financial analytics',
      'Up to 15 shop workspaces',
    ],
    featuresUr: [
      'زیادہ سے زیادہ 10,000 مصنوعات',
      'ماہانہ 25,000 پی او ایس بل',
      'ماہانہ 1,000 اے آئی سوالات',
      'مکمل برانڈڈ بل میکر اور کسٹمر شیئرنگ',
      'واٹس ایپ، ایس ایم ایس اور ای میل سے لامحدود بل',
      'مکمل مالیاتی تجزیہ اور رپورٹس',
      '15 دکان اکاؤنٹس',
    ],
  },
};

export const PLAN_ORDER: PlanId[] = ['free', 'starter', 'business', 'pro'];
