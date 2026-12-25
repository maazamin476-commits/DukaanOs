import type { ExpenseCategory, Language, PaymentMethod, ProductUnit } from './plans';

export interface Translations {
  appName: string;
  tagline: string;
  demoBadge: string;
  demoBanner: string;
  nav: {
    dashboard: string;
    pos: string;
    inventory: string;
    sales: string;
    expenses: string;
    reports: string;
    assistant: string;
    subscription: string;
    settings: string;
  };
  common: {
    save: string;
    cancel: string;
    delete: string;
    edit: string;
    add: string;
    search: string;
    filter: string;
    all: string;
    loading: string;
    empty: string;
    error: string;
    retry: string;
    signOut: string;
    print: string;
    close: string;
    exportCsv: string;
    confirm: string;
    actions: string;
    date: string;
    amount: string;
    status: string;
    category: string;
    total: string;
    subtotal: string;
    discount: string;
    tax: string;
    profit: string;
    revenue: string;
    notes: string;
    upgradePlan: string;
    lowStock: string;
    outOfStock: string;
    inStock: string;
    switchShop: string;
    newShop: string;
    tryDemoShop: string;
  };
  auth: {
    headline: string;
    subheadline: string;
    loginTab: string;
    signupTab: string;
    email: string;
    password: string;
    fullName: string;
    signInBtn: string;
    createAccountBtn: string;
    continueWithGoogle: string;
    orDivider: string;
    emailNote: string;
    verifyTitle: string;
    verifyDesc: string;
    resendEmail: string;
    iveVerified: string;
    verifiedSent: string;
  };
  onboarding: {
    title: string;
    subtitle: string;
    shopName: string;
    shopNamePlaceholder: string;
    category: string;
    city: string;
    phone: string;
    address: string;
    taxRate: string;
    createRealShop: string;
    createDemoShop: string;
    demoHelper: string;
  };
  dashboard: {
    title: string;
    todaySales: string;
    todayExpenses: string;
    estimatedProfit: string;
    totalProducts: string;
    lowStockAlerts: string;
    salesChartTitle: string;
    recentSalesTitle: string;
    topProductsTitle: string;
    monthSummary: string;
    noSalesYet: string;
    startPos: string;
    addInventory: string;
    invoices: string;
    netProfit: string;
  };
  inventory: {
    title: string;
    addProduct: string;
    editProduct: string;
    productName: string;
    sku: string;
    category: string;
    purchasePrice: string;
    sellingPrice: string;
    stockQty: string;
    lowStockThreshold: string;
    unit: string;
    margin: string;
    emptyTitle: string;
    emptyDesc: string;
    restock: string;
    deleteConfirm: string;
    limitReached: string;
    lowStockOnly: string;
  };
  pos: {
    title: string;
    searchProducts: string;
    cart: string;
    emptyCart: string;
    addToCart: string;
    customerName: string;
    customerPhone: string;
    paymentMethod: string;
    amountPaid: string;
    changeDue: string;
    completeSale: string;
    processing: string;
    invoiceTitle: string;
    invoiceNumber: string;
    thankYou: string;
    newSale: string;
    clearCart: string;
    insufficientStock: string;
  };
  sales: {
    title: string;
    emptyTitle: string;
    emptyDesc: string;
    viewInvoice: string;
    voidSale: string;
    voidConfirm: string;
    completed: string;
    voided: string;
    items: string;
    customer: string;
    walkIn: string;
  };
  expenses: {
    title: string;
    addExpense: string;
    editExpense: string;
    expenseTitle: string;
    todayTotal: string;
    monthTotal: string;
    emptyTitle: string;
    emptyDesc: string;
    deleteConfirm: string;
  };
  reports: {
    title: string;
    dailyTab: string;
    weeklyTab: string;
    monthlyTab: string;
    bestSelling: string;
    grossProfit: string;
    totalExpenses: string;
    netProfit: string;
    totalRevenue: string;
    unitsSold: string;
    noData: string;
    compareMonths: string;
  };
  assistant: {
    title: string;
    subtitle: string;
    placeholder: string;
    askBtn: string;
    thinking: string;
    queriesUsed: string;
    suggestions: string[];
    clearHistory: string;
    emptyState: string;
    disclaimer: string;
  };
  subscription: {
    title: string;
    subtitle: string;
    currentPlan: string;
    perMonth: string;
    freeForever: string;
    switchToPlan: string;
    activePlan: string;
    usageTitle: string;
    productsUsed: string;
    salesUsed: string;
    aiUsed: string;
    planUpdated: string;
    demoNote: string;
  };
  settings: {
    title: string;
    shopDetails: string;
    languagePref: string;
    saveChanges: string;
    savedToast: string;
    dangerZone: string;
    deleteShop: string;
    deleteShopWarn: string;
  };
  payments: Record<PaymentMethod, string>;
  expenseCategories: Record<ExpenseCategory, string>;
  units: Record<ProductUnit, string>;
}

const en: Translations = {
  appName: 'DukaanOS AI',
  tagline: 'Smart retail management for Pakistan',
  demoBadge: 'Demo Shop · Sample Data',
  demoBanner: 'You are viewing a clearly labelled Demo Shop with sample PKR records. Create your own shop anytime for live business tracking.',
  nav: {
    dashboard: 'Dashboard',
    pos: 'Point of Sale',
    inventory: 'Inventory',
    sales: 'Sales History',
    expenses: 'Expenses',
    reports: 'Reports',
    assistant: 'AI Assistant',
    subscription: 'Plans',
    settings: 'Settings',
  },
  common: {
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    edit: 'Edit',
    add: 'Add',
    search: 'Search',
    filter: 'Filter',
    all: 'All',
    loading: 'Loading...',
    empty: 'No records yet',
    error: 'Something went wrong',
    retry: 'Retry',
    signOut: 'Sign Out',
    print: 'Print Invoice',
    close: 'Close',
    exportCsv: 'Export CSV',
    confirm: 'Confirm',
    actions: 'Actions',
    date: 'Date',
    amount: 'Amount',
    status: 'Status',
    category: 'Category',
    total: 'Total',
    subtotal: 'Subtotal',
    discount: 'Discount',
    tax: 'Sales Tax',
    profit: 'Gross Profit',
    revenue: 'Revenue',
    notes: 'Notes',
    upgradePlan: 'Upgrade Plan',
    lowStock: 'Low Stock',
    outOfStock: 'Out of Stock',
    inStock: 'In Stock',
    switchShop: 'Switch Shop',
    newShop: 'New Shop',
    tryDemoShop: 'Create Demo Shop',
  },
  auth: {
    headline: 'Run every counter, shelf, and rupee from one workspace.',
    subheadline: 'Built for Pakistani retailers with real-time PKR billing, JazzCash & Easypaisa tracking, isolated shop accounts, and Gemini-powered business insights.',
    loginTab: 'Sign In',
    signupTab: 'Create Account',
    email: 'Email address',
    password: 'Password',
    fullName: 'Full name',
    signInBtn: 'Sign In',
    createAccountBtn: 'Create Account',
    continueWithGoogle: 'Continue with Google',
    orDivider: 'or continue with email',
    emailNote: 'Google Sign-In works immediately. Email/Password accounts require verification before writing shop data.',
    verifyTitle: 'Verify your email address',
    verifyDesc: 'For account security and multi-tenant data isolation, please click the verification link sent to your email before creating or updating shop records.',
    resendEmail: 'Resend verification email',
    iveVerified: 'I have verified — continue',
    verifiedSent: 'Verification email sent. Check your inbox or spam folder.',
  },
  onboarding: {
    title: 'Set up your shop',
    subtitle: 'Each shop has its own isolated database, inventory, invoices, and financial reports.',
    shopName: 'Shop name',
    shopNamePlaceholder: 'e.g. Al-Madina Mart',
    category: 'Business category',
    city: 'City',
    phone: 'Phone number (optional)',
    address: 'Shop address (optional)',
    taxRate: 'Default GST / tax rate (%)',
    createRealShop: 'Create Shop Workspace',
    createDemoShop: 'Create Demo Shop (Sample Data)',
    demoHelper: 'Want to explore first? This creates a separate shop labelled Demo Shop with sample Pakistani retail products, sales, and expenses.',
  },
  dashboard: {
    title: 'Business Overview',
    todaySales: "Today's Sales",
    todayExpenses: "Today's Expenses",
    estimatedProfit: 'Est. Gross Profit (Today)',
    totalProducts: 'Total Products',
    lowStockAlerts: 'Low Stock Alerts',
    salesChartTitle: 'Last 14 Days Sales & Profit (PKR)',
    recentSalesTitle: 'Recent Invoices',
    topProductsTitle: 'Low Stock Restock Queue',
    monthSummary: 'This Month Summary',
    noSalesYet: 'No sales recorded yet. Complete your first checkout in Point of Sale to populate live charts.',
    startPos: 'Open Point of Sale',
    addInventory: 'Add Products',
    invoices: 'invoices',
    netProfit: 'Net Profit',
  },
  inventory: {
    title: 'Inventory Management',
    addProduct: 'Add Product',
    editProduct: 'Edit Product',
    productName: 'Product name',
    sku: 'SKU / Code',
    category: 'Category',
    purchasePrice: 'Purchase price (PKR)',
    sellingPrice: 'Selling price (PKR)',
    stockQty: 'Stock quantity',
    lowStockThreshold: 'Low stock alert at',
    unit: 'Unit',
    margin: 'Margin',
    emptyTitle: 'Your inventory is empty',
    emptyDesc: 'Add your first product with cost and selling prices to start billing in Point of Sale.',
    restock: 'Restock',
    deleteConfirm: 'Delete this product permanently? Past invoices will remain intact.',
    limitReached: 'Product limit reached for your current plan. Upgrade to add more products.',
    lowStockOnly: 'Low Stock Only',
  },
  pos: {
    title: 'Point of Sale',
    searchProducts: 'Search products by name, SKU, or category...',
    cart: 'Current Bill',
    emptyCart: 'Select products on the left to start a bill.',
    addToCart: 'Add',
    customerName: 'Customer name (optional)',
    customerPhone: 'Customer phone (optional)',
    paymentMethod: 'Payment method',
    amountPaid: 'Amount received (PKR)',
    changeDue: 'Change to return',
    completeSale: 'Complete Sale & Print',
    processing: 'Validating on server...',
    invoiceTitle: 'Tax Invoice / Cash Memo',
    invoiceNumber: 'Invoice #',
    thankYou: 'Thank you for shopping with us!',
    newSale: 'New Sale',
    clearCart: 'Clear',
    insufficientStock: 'Insufficient stock available for this quantity.',
  },
  sales: {
    title: 'Sales History & Invoices',
    emptyTitle: 'No completed sales yet',
    emptyDesc: 'Sales completed through Point of Sale will appear here with printable invoices.',
    viewInvoice: 'Receipt',
    voidSale: 'Void',
    voidConfirm: 'Void this completed sale? Voided sales are locked permanently and excluded from active totals.',
    completed: 'Completed',
    voided: 'Voided',
    items: 'items',
    customer: 'Customer',
    walkIn: 'Walk-in Customer',
  },
  expenses: {
    title: 'Expense Ledger',
    addExpense: 'Record Expense',
    editExpense: 'Edit Expense',
    expenseTitle: 'Description',
    todayTotal: "Today's Expenses",
    monthTotal: 'This Month Expenses',
    emptyTitle: 'No expenses recorded',
    emptyDesc: 'Track shop rent, electricity, salaries, transport, and supplies to measure real net profit.',
    deleteConfirm: 'Delete this expense entry?',
  },
  reports: {
    title: 'Financial Reports',
    dailyTab: 'Daily',
    weeklyTab: 'Weekly',
    monthlyTab: 'Monthly',
    bestSelling: 'Best-Selling Products',
    grossProfit: 'Gross Profit',
    totalExpenses: 'Total Expenses',
    netProfit: 'Net Profit',
    totalRevenue: 'Total Revenue',
    unitsSold: 'Units Sold',
    noData: 'Record sales and expenses to unlock live financial reports.',
    compareMonths: 'This Month vs Last Month',
  },
  assistant: {
    title: 'AI Business Assistant',
    subtitle: 'Answers strictly from your shop’s actual Firestore inventory, sales, and expense records.',
    placeholder: 'Ask about best sellers, restocking, monthly sales, or profit...',
    askBtn: 'Ask AI',
    thinking: 'Analyzing your shop data...',
    queriesUsed: 'AI queries used this month',
    suggestions: [
      'Which products sold best?',
      'Which products need restocking?',
      "Summarize this month's sales.",
      'Compare sales this month with last month.',
    ],
    clearHistory: 'Clear History',
    emptyState: 'Ask a question below or pick a quick prompt to analyze your live shop records.',
    disclaimer: 'Powered by Gemini on the server. Responses are strictly grounded in your authenticated shop data.',
  },
  subscription: {
    title: 'Subscription Plans',
    subtitle: 'Manage your shop plan and feature limits transparently in Pakistani Rupees.',
    currentPlan: 'Current plan',
    perMonth: '/ month',
    freeForever: 'Free forever',
    switchToPlan: 'Switch to Plan',
    activePlan: 'Active Plan',
    usageTitle: 'Current Month Usage',
    productsUsed: 'Inventory Products',
    salesUsed: 'Monthly Invoices',
    aiUsed: 'AI Assistant Queries',
    planUpdated: 'Subscription plan updated for this shop.',
    demoNote: 'Plan upgrades apply immediately for workspace evaluation without charging a payment card.',
  },
  settings: {
    title: 'Shop Settings',
    shopDetails: 'Shop Profile & Tax',
    languagePref: 'Interface Language',
    saveChanges: 'Save Changes',
    savedToast: 'Shop settings saved.',
    dangerZone: 'Workspace Management',
    deleteShop: 'Delete This Shop',
    deleteShopWarn: 'Deleting a shop removes its root configuration. Export your reports before removing.',
  },
  payments: {
    cash: 'Cash',
    jazzcash: 'JazzCash',
    easypaisa: 'Easypaisa',
    bank_transfer: 'Bank Transfer',
    card: 'Debit / Credit Card',
  },
  expenseCategories: {
    rent: 'Shop Rent',
    electricity: 'Electricity / WAPDA',
    salaries: 'Staff Salaries',
    supplies: 'Packaging & Supplies',
    transport: 'Transport & Delivery',
    marketing: 'Marketing',
    maintenance: 'Maintenance & Repair',
    internet: 'Internet & Phone',
    other: 'Other',
  },
  units: {
    pcs: 'pcs',
    kg: 'kg',
    g: 'g',
    pack: 'pack',
    bottle: 'bottle',
    box: 'box',
    liter: 'liter',
    dozen: 'dozen',
    meter: 'meter',
  },
};

const ur: Translations = {
  appName: 'DukaanOS AI',
  tagline: 'پاکستان کی دکانوں کے لیے جدید مینجمنٹ سسٹم',
  demoBadge: 'ڈیمو دکان · فرضی ڈیٹا',
  demoBanner: 'آپ اس وقت ڈیمو دکان دیکھ رہے ہیں جس میں صرف نمونے کا ڈیٹا ہے۔ حقیقی کاروبار کے لیے نئی دکان بنائیں۔',
  nav: {
    dashboard: 'ڈیش بورڈ',
    pos: 'پوائنٹ آف سیل',
    inventory: 'انوینٹری',
    sales: 'فروخت کی تاریخ',
    expenses: 'اخراجات',
    reports: 'رپورٹس',
    assistant: 'اے آئی اسسٹنٹ',
    subscription: 'پلانز',
    settings: 'سیٹنگز',
  },
  common: {
    save: 'محفوظ کریں',
    cancel: 'منسوخ کریں',
    delete: 'حذف کریں',
    edit: 'ترمیم کریں',
    add: 'شامل کریں',
    search: 'تلاش کریں',
    filter: 'فلٹر',
    all: 'تمام',
    loading: 'لوڈ ہو رہا ہے...',
    empty: 'ابھی کوئی ریکارڈ نہیں',
    error: 'کچھ غلط ہو گیا',
    retry: 'دوبارہ کوشش کریں',
    signOut: 'سائن آؤٹ',
    print: 'بل پرنٹ کریں',
    close: 'بند کریں',
    exportCsv: 'سی ایس وی ڈاؤن لوڈ',
    confirm: 'تصدیق کریں',
    actions: 'اعمال',
    date: 'تاریخ',
    amount: 'رقم',
    status: 'حیثیت',
    category: 'زمرہ',
    total: 'کل رقم',
    subtotal: 'ذیلی کل',
    discount: 'رعایت',
    tax: 'ٹیکس',
    profit: 'منافع',
    revenue: 'آمدنی',
    notes: 'نوٹس',
    upgradePlan: 'پلان اپ گریڈ کریں',
    lowStock: 'کم اسٹاک',
    outOfStock: 'اسٹاک ختم',
    inStock: 'دستیاب',
    switchShop: 'دکان تبدیل کریں',
    newShop: 'نئی دکان',
    tryDemoShop: 'ڈیمو دکان بنائیں',
  },
  auth: {
    headline: 'اپنی دکان کی ہر فروخت، اسٹاک اور حساب ایک جگہ سنبھالیں۔',
    subheadline: 'پاکستانی دکانداروں کے لیے بنایا گیا نظام: روپے میں بلنگ، جاز کیش اور ایزی پیسہ ٹریکنگ، محفوظ دکان اکاؤنٹس اور اے آئی رہنمائی۔',
    loginTab: 'لاگ ان',
    signupTab: 'اکاؤنٹ بنائیں',
    email: 'ای میل ایڈریس',
    password: 'پاس ورڈ',
    fullName: 'پورا نام',
    signInBtn: 'لاگ ان کریں',
    createAccountBtn: 'اکاؤنٹ بنائیں',
    continueWithGoogle: 'گوگل کے ساتھ جاری رکھیں',
    orDivider: 'یا ای میل کے ساتھ',
    emailNote: 'گوگل سائن ان فوراً کام کرتا ہے۔ ای میل اکاؤنٹ کے لیے تصدیق لازمی ہے۔',
    verifyTitle: 'اپنے ای میل کی تصدیق کریں',
    verifyDesc: 'محفوظ ڈیٹا کے لیے براہ کرم اپنے ای میل پر بھیجے گئے تصدیقی لنک پر کلک کریں۔',
    resendEmail: 'تصدیقی ای میل دوبارہ بھیجیں',
    iveVerified: 'میں نے تصدیق کر دی ہے',
    verifiedSent: 'تصدیقی ای میل بھیج دیا گیا ہے۔',
  },
  onboarding: {
    title: 'اپنی دکان سیٹ اپ کریں',
    subtitle: 'ہر دکان کا ڈیٹا، انوینٹری، بل اور رپورٹس مکمل طور پر محفوظ اور الگ ہیں۔',
    shopName: 'دکان کا نام',
    shopNamePlaceholder: 'مثلاً المدینہ مارٹ',
    category: 'کاروبار کی قسم',
    city: 'شہر',
    phone: 'فون نمبر (اختیاری)',
    address: 'پتہ (اختیاری)',
    taxRate: 'ٹیکس کی شرح (%)',
    createRealShop: 'دکان بنائیں',
    createDemoShop: 'ڈیمو دکان بنائیں (نمونہ ڈیٹا)',
    demoHelper: 'پہلے آزمانا چاہتے ہیں؟ یہ ایک الگ ڈیمو دکان بنائے گا جس میں نمونے کا ڈیٹا ہوگا۔',
  },
  dashboard: {
    title: 'کاروباری جائزہ',
    todaySales: 'آج کی فروخت',
    todayExpenses: 'آج کے اخراجات',
    estimatedProfit: 'اندازاً منافع (آج)',
    totalProducts: 'کل مصنوعات',
    lowStockAlerts: 'کم اسٹاک الرٹس',
    salesChartTitle: 'گزشتہ 14 دن کی فروخت اور منافع (PKR)',
    recentSalesTitle: 'حالیہ بل',
    topProductsTitle: 'ری اسٹاک کی ضرورت والی مصنوعات',
    monthSummary: 'اس ماہ کا خلاصہ',
    noSalesYet: 'ابھی تک کوئی فروخت ریکارڈ نہیں ہوئی۔ پی او ایس سے پہلا بل بنائیں۔',
    startPos: 'پی او ایس کھولیں',
    addInventory: 'مصنوعات شامل کریں',
    invoices: 'بل',
    netProfit: 'خالص منافع',
  },
  inventory: {
    title: 'انوینٹری مینجمنٹ',
    addProduct: 'پروڈکٹ شامل کریں',
    editProduct: 'پروڈکٹ میں ترمیم',
    productName: 'پروڈکٹ کا نام',
    sku: 'ایس کے یو / کوڈ',
    category: 'زمرہ',
    purchasePrice: 'خریداری قیمت (PKR)',
    sellingPrice: 'فروخت قیمت (PKR)',
    stockQty: 'موجودہ اسٹاک',
    lowStockThreshold: 'کم اسٹاک الرٹ حد',
    unit: 'اکائی',
    margin: 'منافع',
    emptyTitle: 'آپ کی انوینٹری خالی ہے',
    emptyDesc: 'بلنگ شروع کرنے کے لیے اپنی پہلی پروڈکٹ شامل کریں۔',
    restock: 'اسٹاک بڑھائیں',
    deleteConfirm: 'کیا آپ واقعی یہ پروڈکٹ حذف کرنا چاہتے ہیں؟',
    limitReached: 'آپ کے پلان کی مصنوعات کی حد پوری ہو گئی ہے۔',
    lowStockOnly: 'صرف کم اسٹاک',
  },
  pos: {
    title: 'پوائنٹ آف سیل',
    searchProducts: 'نام، کوڈ یا زمرے سے پروڈکٹ تلاش کریں...',
    cart: 'موجودہ بل',
    emptyCart: 'بل بنانے کے لیے مصنوعات منتخب کریں۔',
    addToCart: 'شامل کریں',
    customerName: 'گاہک کا نام (اختیاری)',
    customerPhone: 'گاہک کا فون (اختیاری)',
    paymentMethod: 'ادائیگی کا طریقہ',
    amountPaid: 'وصول شدہ رقم (PKR)',
    changeDue: 'واپسی رقم',
    completeSale: 'فروخت مکمل کریں اور پرنٹ',
    processing: 'سرور پر تصدیق ہو رہی ہے...',
    invoiceTitle: 'فروخت کی رسید',
    invoiceNumber: 'بل نمبر',
    thankYou: 'خریداری کا شکریہ!',
    newSale: 'نیا بل',
    clearCart: 'خالی کریں',
    insufficientStock: 'اتنی مقدار اسٹاک میں دستیاب نہیں۔',
  },
  sales: {
    title: 'فروخت کی تاریخ',
    emptyTitle: 'ابھی کوئی فروخت نہیں ہوئی',
    emptyDesc: 'پی او ایس کے تمام بل یہاں محفوظ ہوں گے۔',
    viewInvoice: 'رسید',
    voidSale: 'منسوخ کریں',
    voidConfirm: 'کیا آپ اس بل کو منسوخ کرنا چاہتے ہیں؟',
    completed: 'مکمل',
    voided: 'منسوخ',
    items: 'اشیاء',
    customer: 'گاہک',
    walkIn: 'عام گاہک',
  },
  expenses: {
    title: 'اخراجات کا کھاتہ',
    addExpense: 'خرچ درج کریں',
    editExpense: 'خرچ میں ترمیم',
    expenseTitle: 'تفصیل',
    todayTotal: 'آج کے اخراجات',
    monthTotal: 'اس ماہ کے اخراجات',
    emptyTitle: 'کوئی اخراجات درج نہیں',
    emptyDesc: 'کرایہ، بجلی، تنخواہیں اور دیگر اخراجات یہاں درج کریں۔',
    deleteConfirm: 'کیا یہ خرچ حذف کریں؟',
  },
  reports: {
    title: 'مالیاتی رپورٹس',
    dailyTab: 'روزانہ',
    weeklyTab: 'ہفتہ وار',
    monthlyTab: 'ماہانہ',
    bestSelling: 'سب سے زیادہ فروخت ہونے والی اشیاء',
    grossProfit: 'مجموعی منافع',
    totalExpenses: 'کل اخراجات',
    netProfit: 'خالص منافع',
    totalRevenue: 'کل آمدنی',
    unitsSold: 'فروخت شدہ تعداد',
    noData: 'رپورٹس دیکھنے کے لیے فروخت اور اخراجات درج کریں۔',
    compareMonths: 'اس ماہ بمقابلہ گزشتہ ماہ',
  },
  assistant: {
    title: 'اے آئی بزنس اسسٹنٹ',
    subtitle: 'صرف آپ کی دکان کے اصل ریکارڈ کی بنیاد پر جوابات۔',
    placeholder: 'زیادہ بکنے والی اشیاء، اسٹاک یا منافع کے بارے میں پوچھیں...',
    askBtn: 'پوچھیں',
    thinking: 'ڈیٹا کا جائزہ لیا جا رہا ہے...',
    queriesUsed: 'اس ماہ استعمال شدہ سوالات',
    suggestions: [
      'کون سی مصنوعات سب سے زیادہ فروخت ہوئیں؟',
      'کن مصنوعات کو دوبارہ منگوانے کی ضرورت ہے؟',
      'اس ماہ کی فروخت کا خلاصہ بتائیں۔',
      'اس ماہ اور گزشتہ ماہ کی فروخت کا موازنہ کریں۔',
    ],
    clearHistory: 'تاریخ صاف کریں',
    emptyState: 'نیچے اپنا سوال لکھیں یا فوری تجویز منتخب کریں۔',
    disclaimer: 'جوابات صرف آپ کی دکان کے حقیقی ڈیٹا پر مبنی ہیں۔',
  },
  subscription: {
    title: 'سبسکرپشن پلانز',
    subtitle: 'اپنی دکان کی ضرورت کے مطابق پلان منتخب کریں۔',
    currentPlan: 'موجودہ پلان',
    perMonth: '/ ماہ',
    freeForever: 'ہمیشہ فری',
    switchToPlan: 'یہ پلان منتخب کریں',
    activePlan: 'فعال پلان',
    usageTitle: 'اس ماہ کا استعمال',
    productsUsed: 'انوینٹری مصنوعات',
    salesUsed: 'ماہانہ بل',
    aiUsed: 'اے آئی سوالات',
    planUpdated: 'پلان کامیابی سے تبدیل ہو گیا۔',
    demoNote: 'ٹیسٹنگ کے دوران پلان فوراً تبدیل ہو جاتا ہے۔',
  },
  settings: {
    title: 'دکان کی سیٹنگز',
    shopDetails: 'دکان کی معلومات اور ٹیکس',
    languagePref: 'زبان کا انتخاب',
    saveChanges: 'تبدیلیاں محفوظ کریں',
    savedToast: 'سیٹنگز محفوظ ہو گئیں۔',
    dangerZone: 'دکان کا انتظام',
    deleteShop: 'یہ دکان حذف کریں',
    deleteShopWarn: 'دکان حذف کرنے سے پہلے رپورٹس ڈاؤن لوڈ کر لیں۔',
  },
  payments: {
    cash: 'نقد',
    jazzcash: 'جاز کیش',
    easypaisa: 'ایزی پیسہ',
    bank_transfer: 'بینک ٹرانسفر',
    card: 'کارڈ',
  },
  expenseCategories: {
    rent: 'دکان کا کرایہ',
    electricity: 'بجلی بل',
    salaries: 'تنخواہیں',
    supplies: 'پیکنگ اور سامان',
    transport: 'کرایہ و ترسیل',
    marketing: 'مارکیٹنگ',
    maintenance: 'مرمت',
    internet: 'انٹرنیٹ اور فون',
    other: 'دیگر',
  },
  units: {
    pcs: 'عدد',
    kg: 'کلو',
    g: 'گرام',
    pack: 'پیک',
    bottle: 'بوتل',
    box: 'ڈبہ',
    liter: 'لیٹر',
    dozen: 'درجن',
    meter: 'میٹر',
  },
};

export function getTranslations(lang: Language): Translations {
  return lang === 'ur' ? ur : en;
}
