import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { z } from 'zod';
import { EASYPAISA_PAYMENT_NUMBER, PLANS } from './src/lib/plans.ts';

const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = process.cwd();

// Load Firebase projectId (used solely for IAM-free ID token verification via verifyIdToken)
const firebaseConfigPath = path.resolve(ROOT_DIR, 'firebase-applet-config.json');
let firebaseProjectId = process.env.FIREBASE_PROJECT_ID || '';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));
    if (typeof parsed.projectId === 'string' && parsed.projectId.length > 0) {
      firebaseProjectId = parsed.projectId;
    }
  } catch (err) {
    console.error('Failed to read firebase-applet-config.json:', err);
  }
}

const adminApp =
  getApps().length > 0
    ? getApp()
    : initializeApp(firebaseProjectId ? { projectId: firebaseProjectId } : undefined);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

interface AuthenticatedRequest extends express.Request {
  authUid?: string;
  authEmail?: string;
  emailVerified?: boolean;
}

async function requireAuth(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Missing bearer token.' });
    return;
  }
  const token = header.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Empty token.' });
    return;
  }
  try {
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    req.authUid = decoded.uid;
    req.authEmail = decoded.email;
    req.emailVerified = decoded.email_verified === true;
    next();
  } catch (err) {
    console.error('Token verification failed:', err instanceof Error ? err.message : String(err));
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function getPakistanDateParts(): { dateStr: string; monthStr: string; compactDate: string } {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const dateStr = fmt.format(now);
  const monthStr = dateStr.slice(0, 7);
  const compactDate = dateStr.replace(/-/g, '');
  return { dateStr, monthStr, compactDate };
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'dukaanos-api' });
});

// Server-side financial validation for POS checkout
const saleValidationSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1).max(128).regex(/^[a-zA-Z0-9_\-]+$/),
        productName: z.string().min(1).max(120),
        sku: z.string().min(1).max(40),
        quantity: z.number().int().min(1).max(100000),
        unitCost: z.number().finite().min(0).max(100000000),
        unitPrice: z.number().finite().min(0).max(100000000),
      })
    )
    .min(1)
    .max(50),
  discountAmount: z.number().finite().min(0).max(1000000000).default(0),
  taxRate: z.number().finite().min(0).max(30).default(0),
  amountPaid: z.number().finite().min(0).max(1000000000),
  paymentMethod: z.enum(['cash', 'jazzcash', 'easypaisa', 'bank_transfer', 'card']),
  customerName: z.string().max(100).optional(),
  customerPhone: z.string().max(30).optional(),
});

app.post('/api/sales/validate', requireAuth, (req: AuthenticatedRequest, res) => {
  if (!req.emailVerified) {
    res.status(403).json({ error: 'Please verify your email address before recording sales.' });
    return;
  }
  const parsed = saleValidationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid sale payload.',
      details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    });
    return;
  }

  const { items, discountAmount, taxRate, amountPaid, paymentMethod, customerName, customerPhone } =
    parsed.data;

  // Reject duplicate product IDs to prevent double stock deduction ambiguity
  const seenIds = new Set<string>();
  for (const item of items) {
    if (seenIds.has(item.productId)) {
      res.status(400).json({ error: `Duplicate product in cart: ${item.productName}` });
      return;
    }
    seenIds.add(item.productId);
  }

  let subtotal = 0;
  let totalCost = 0;
  let itemCount = 0;
  let topItem = items[0];

  const normalizedItems = items.map((item) => {
    const unitCost = roundMoney(item.unitCost);
    const unitPrice = roundMoney(item.unitPrice);
    const lineTotal = roundMoney(unitPrice * item.quantity);
    const lineCost = roundMoney(unitCost * item.quantity);
    const lineProfit = roundMoney(lineTotal - lineCost);

    subtotal = roundMoney(subtotal + lineTotal);
    totalCost = roundMoney(totalCost + lineCost);
    itemCount += item.quantity;
    if (lineTotal > roundMoney(topItem.unitPrice * topItem.quantity)) {
      topItem = item;
    }

    return {
      productId: item.productId,
      productName: item.productName.trim(),
      sku: item.sku.trim(),
      quantity: item.quantity,
      unitCost,
      unitPrice,
      lineTotal,
      lineCost,
      lineProfit,
    };
  });

  const normalizedDiscount = roundMoney(discountAmount);
  if (normalizedDiscount > subtotal) {
    res.status(400).json({ error: 'Discount cannot exceed the subtotal.' });
    return;
  }

  const taxableBase = roundMoney(subtotal - normalizedDiscount);
  const taxAmount = roundMoney((taxableBase * taxRate) / 100);
  const totalAmount = roundMoney(taxableBase + taxAmount);
  const grossProfit = roundMoney(taxableBase - totalCost);
  const normalizedPaid = roundMoney(amountPaid);

  if (normalizedPaid < totalAmount) {
    res.status(400).json({
      error: `Amount paid (Rs. ${normalizedPaid.toLocaleString()}) is less than total due (Rs. ${totalAmount.toLocaleString()}).`,
    });
    return;
  }

  const changeGiven = roundMoney(normalizedPaid - totalAmount);
  const { dateStr, monthStr, compactDate } = getPakistanDateParts();
  const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
  const invoiceNumber = `INV-${compactDate}-${suffix}`;

  res.json({
    invoiceNumber,
    saleDate: dateStr,
    saleMonth: monthStr,
    subtotal,
    discountAmount: normalizedDiscount,
    taxRate: roundMoney(taxRate),
    taxAmount,
    totalAmount,
    totalCost,
    grossProfit,
    amountPaid: normalizedPaid,
    changeGiven,
    itemCount,
    topItemName: topItem.productName.trim(),
    paymentMethod,
    customerName: customerName?.trim() || undefined,
    customerPhone: customerPhone?.trim() || undefined,
    items: normalizedItems,
  });
});

// Server-side expense validation
const expenseValidationSchema = z.object({
  title: z.string().trim().min(2).max(120),
  category: z.enum([
    'rent',
    'electricity',
    'salaries',
    'supplies',
    'transport',
    'marketing',
    'maintenance',
    'internet',
    'other',
  ]),
  amount: z.number().finite().positive().max(1000000000),
  paymentMethod: z.enum(['cash', 'jazzcash', 'easypaisa', 'bank_transfer', 'card']),
  expenseDate: z.string().regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/),
  notes: z.string().max(300).optional(),
});

app.post('/api/expenses/validate', requireAuth, (req: AuthenticatedRequest, res) => {
  if (!req.emailVerified) {
    res.status(403).json({ error: 'Please verify your email address before recording expenses.' });
    return;
  }
  const parsed = expenseValidationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid expense details.',
      details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    });
    return;
  }
  const d = parsed.data;
  res.json({
    title: d.title,
    category: d.category,
    amount: roundMoney(d.amount),
    paymentMethod: d.paymentMethod,
    expenseDate: d.expenseDate,
    expenseMonth: d.expenseDate.slice(0, 7),
    notes: d.notes?.trim() || undefined,
  });
});

// Server-side subscription plan limits verification
const planCheckSchema = z.object({
  plan: z.enum(['free', 'starter', 'business', 'pro']),
});

app.post('/api/subscriptions/verify', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = planCheckSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid subscription plan.' });
    return;
  }
  const plan = PLANS[parsed.data.plan];
  res.json({
    plan,
    requiresPaymentVerification: plan.monthlyPricePkr > 0,
    easypaisaNumber: EASYPAISA_PAYMENT_NUMBER,
    currency: 'PKR',
  });
});

// Server-side bill generation & paid-plan check for customer sharing
const prepareBillSchema = z.object({
  plan: z.enum(['free', 'starter', 'business', 'pro']),
  shopName: z.string().trim().min(1).max(100),
  shopCity: z.string().trim().max(60).optional(),
  shopPhone: z.string().trim().max(30).optional(),
  billType: z.enum(['invoice', 'quotation']).default('invoice'),
  billNumber: z.string().trim().min(2).max(40).optional(),
  billDate: z.string().regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/).optional(),
  dueDate: z.string().regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/).optional(),
  customerName: z.string().trim().max(100).optional(),
  customerPhone: z.string().trim().max(30).optional(),
  customerEmail: z.string().trim().max(150).optional(),
  paymentMethod: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(300).optional(),
  discountAmount: z.number().finite().min(0).max(1000000000).default(0),
  taxRate: z.number().finite().min(0).max(30).default(0),
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        quantity: z.number().finite().positive().max(100000),
        unitPrice: z.number().finite().min(0).max(100000000),
      })
    )
    .min(1)
    .max(50),
});

app.post('/api/bills/prepare', requireAuth, (req: AuthenticatedRequest, res) => {
  const parsed = prepareBillSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid bill details.',
      details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    });
    return;
  }

  const data = parsed.data;
  const planConfig = PLANS[data.plan];
  if (!planConfig.canSendBills) {
    res.status(403).json({
      error: 'Bill making and sending to customers requires a Starter, Business, or Pro plan.',
    });
    return;
  }

  let subtotal = 0;
  const normalizedItems = data.items.map((it) => {
    const unitPrice = roundMoney(it.unitPrice);
    const lineTotal = roundMoney(unitPrice * it.quantity);
    subtotal = roundMoney(subtotal + lineTotal);
    return {
      name: it.name,
      quantity: it.quantity,
      unitPrice,
      lineTotal,
    };
  });

  const discountAmount = roundMoney(data.discountAmount);
  if (discountAmount > subtotal) {
    res.status(400).json({ error: 'Discount cannot exceed the subtotal.' });
    return;
  }
  const taxableBase = roundMoney(subtotal - discountAmount);
  const taxAmount = roundMoney((taxableBase * data.taxRate) / 100);
  const totalAmount = roundMoney(taxableBase + taxAmount);

  const { dateStr, compactDate } = getPakistanDateParts();
  const billNumber =
    data.billNumber ||
    `${data.billType === 'quotation' ? 'QT' : 'BL'}-${compactDate}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const billDate = data.billDate || dateStr;

  const lines: string[] = [
    `*${data.shopName}*`,
    data.shopCity ? data.shopCity : '',
    data.shopPhone ? `Tel: ${data.shopPhone}` : '',
    '----------------------------',
    `${data.billType === 'quotation' ? 'ESTIMATE / QUOTATION' : 'BILL / RECEIPT'}: ${billNumber}`,
    `Date: ${billDate}`,
    data.dueDate ? `Due Date: ${data.dueDate}` : '',
    data.customerName ? `Customer: ${data.customerName}` : '',
    data.paymentMethod ? `Payment: ${data.paymentMethod}` : '',
    '----------------------------',
    ...normalizedItems.map(
      (it) =>
        `${it.name}\n  ${it.quantity} x Rs. ${it.unitPrice.toLocaleString('en-PK')} = Rs. ${it.lineTotal.toLocaleString('en-PK')}`
    ),
    '----------------------------',
    `Subtotal: Rs. ${subtotal.toLocaleString('en-PK')}`,
    discountAmount > 0 ? `Discount: -Rs. ${discountAmount.toLocaleString('en-PK')}` : '',
    taxAmount > 0 ? `Tax (${data.taxRate}%): Rs. ${taxAmount.toLocaleString('en-PK')}` : '',
    `*TOTAL: Rs. ${totalAmount.toLocaleString('en-PK')}*`,
    data.notes && planConfig.customBillBranding ? `\nNote: ${data.notes}` : data.notes ? `\nNote: ${data.notes}` : '',
    '\nThank you for your business!',
  ].filter(Boolean);

  res.json({
    billNumber,
    billDate,
    subtotal,
    discountAmount,
    taxRate: roundMoney(data.taxRate),
    taxAmount,
    totalAmount,
    items: normalizedItems,
    messageText: lines.join('\n'),
  });
});

// Server-side Gemini Business Assistant (grounded strictly on the authenticated shop's live data)
const aiAssistSchema = z.object({
  question: z.string().trim().min(2).max(500),
  language: z.enum(['en', 'ur']).default('en'),
  plan: z.enum(['free', 'starter', 'business', 'pro']).default('free'),
  aiQueriesUsed: z.number().int().min(0).max(100000).default(0),
  businessData: z.object({
    shopName: z.string().max(100),
    category: z.string().max(60),
    city: z.string().max(60),
    isDemo: z.boolean(),
    todayDate: z.string().max(12),
    currentMonth: z.string().max(7),
    previousMonth: z.string().max(7),
    totals: z.object({
      todaySales: z.number(),
      todayInvoices: z.number(),
      todayExpenses: z.number(),
      thisMonthSales: z.number(),
      thisMonthInvoices: z.number(),
      thisMonthGrossProfit: z.number(),
      thisMonthExpenses: z.number(),
      thisMonthNetProfit: z.number(),
      lastMonthSales: z.number(),
      lastMonthInvoices: z.number(),
      lastMonthGrossProfit: z.number(),
      lastMonthExpenses: z.number(),
      totalProducts: z.number(),
      lowStockCount: z.number(),
      outOfStockCount: z.number(),
      inventoryValueAtCost: z.number(),
      inventoryValueAtRetail: z.number(),
    }),
    lowStockProducts: z
      .array(
        z.object({
          name: z.string().max(120),
          sku: z.string().max(40),
          stockQty: z.number(),
          lowStockThreshold: z.number(),
          unit: z.string().max(20),
        })
      )
      .max(30),
    topSellingProducts: z
      .array(
        z.object({
          name: z.string().max(120),
          sku: z.string().max(40),
          qtySold: z.number(),
          revenue: z.number(),
          profit: z.number(),
        })
      )
      .max(20),
    expensesByCategory: z
      .array(
        z.object({
          category: z.string().max(40),
          amount: z.number(),
        })
      )
      .max(15),
    recentSalesDates: z
      .array(
        z.object({
          date: z.string().max(12),
          revenue: z.number(),
          profit: z.number(),
          invoices: z.number(),
        })
      )
      .max(31),
  }),
});

app.post('/api/ai/assist', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = aiAssistSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid AI assistant request payload.' });
    return;
  }

  const { question, language, plan, aiQueriesUsed, businessData } = parsed.data;
  const planConfig = PLANS[plan];

  if (aiQueriesUsed >= planConfig.maxAiQueriesPerMonth) {
    res.status(403).json({
      error:
        language === 'ur'
          ? `آپ نے اپنے ${planConfig.nameUr} کی ماہانہ اے آئی حد (${planConfig.maxAiQueriesPerMonth} سوالات) پوری کر لی ہے۔ براہ کرم اپنا پلان اپ گریڈ کریں۔`
          : `Monthly AI query limit reached (${planConfig.maxAiQueriesPerMonth} queries on ${planConfig.name} plan). Upgrade your plan to continue.`,
    });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server. Please check Settings > Secrets.',
    });
    return;
  }

  const langRule =
    language === 'ur'
      ? 'Respond in clear, polite, practical Urdu (using Nastaliq-friendly Urdu script) while keeping PKR numbers and SKU codes clear in Western digits.'
      : 'Respond in clear, concise, practical English suited for a Pakistani retail shopkeeper.';

  const systemInstruction = [
    'You are DukaanOS AI, a private financial and inventory assistant for a single authenticated shop in Pakistan.',
    'STRICT GROUNDING RULE: Answer ONLY using the exact JSON business snapshot provided by the server for this shop.',
    'NEVER invent products, sales, dates, customer names, percentages, or estimates that cannot be directly derived from the snapshot.',
    'All currency amounts are Pakistani Rupees (PKR / Rs.).',
    'If the snapshot lacks data (for example 0 sales or 0 expenses in a period), explicitly state that no data is recorded yet and suggest a next step.',
    'Format answers cleanly with short plain-text bullet lines (no markdown tables, no code blocks, no filler).',
    langRule,
  ].join(' ');

  const prompt = `Shop business snapshot (authoritative data for "${businessData.shopName}"):\n${JSON.stringify(
    businessData,
    null,
    2
  )}\n\nShopkeeper's question: ${question}`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const answer = interaction.output_text?.trim();
    if (!answer) {
      res.status(502).json({ error: 'The AI assistant returned an empty response. Please try again.' });
      return;
    }

    res.json({
      answer,
      model: 'gemini-helium',
      remainingQueries: Math.max(0, planConfig.maxAiQueriesPerMonth - (aiQueriesUsed + 1)),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('Gemini API error:', msg);
    if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
      res.status(502).json({
        error: 'Gemini API authentication failed. Please verify GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }
    if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
      res.status(429).json({
        error: 'Gemini API rate limit reached. Please wait a moment and try again.',
      });
      return;
    }
    res.status(502).json({ error: 'Unable to reach the AI assistant right now. Please try again shortly.' });
  }
});

// Mount Vite in dev or static dist in production
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DukaanOS AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
