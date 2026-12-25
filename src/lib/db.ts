import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { getCurrentMonthPKT, getDateDaysAgoPKT, getTodayPKT, roundMoney, sanitizeId } from './format';
import type { ExpenseCategory, Language, PaymentMethod, PlanId, ProductUnit } from './plans';
import type {
  AiLog,
  Expense,
  Product,
  Sale,
  SaleItem,
  Shop,
  UpgradeRequest,
  UserProfile,
  ValidatedSalePayload,
} from '../types/dukaan';

// --- Users ---
export async function ensureUserProfile(
  uid: string,
  email: string,
  displayName: string
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const profile: UserProfile = {
      uid,
      email: email.slice(0, 200),
      displayName: (displayName || email.split('@')[0] || 'Shop Owner').slice(0, 100),
      preferredLang: 'en',
      activeShopId: '',
    };
    await setDoc(ref, {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return profile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  patch: { preferredLang?: Language; activeShopId?: string; displayName?: string }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.preferredLang) cleanPatch.preferredLang = patch.preferredLang;
    if (patch.activeShopId !== undefined) cleanPatch.activeShopId = patch.activeShopId.slice(0, 128);
    if (patch.displayName) cleanPatch.displayName = patch.displayName.trim().slice(0, 100);
    await updateDoc(doc(db, 'users', uid), cleanPatch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Shops ---
export async function listUserShops(uid: string): Promise<Shop[]> {
  const path = 'shops';
  try {
    const q = query(collection(db, 'shops'), where('ownerId', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Shop, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createShop(
  uid: string,
  input: {
    name: string;
    category: string;
    city: string;
    phone?: string;
    address?: string;
    taxRate: number;
    isDemo?: boolean;
  }
): Promise<Shop> {
  const shopId = sanitizeId(input.isDemo ? 'demo' : 'shop');
  const path = `shops/${shopId}`;
  const currentMonth = getCurrentMonthPKT();
  const payload: Record<string, unknown> = {
    ownerId: uid,
    name: input.name.trim().slice(0, 100),
    category: input.category.trim().slice(0, 60),
    city: input.city.trim().slice(0, 60),
    currency: 'PKR',
    taxRate: Math.min(30, Math.max(0, Number(input.taxRate) || 0)),
    isDemo: Boolean(input.isDemo),
    plan: 'free' as PlanId,
    planStatus: 'active',
    aiQueriesUsed: 0,
    aiQueriesMonth: currentMonth,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.phone?.trim()) payload.phone = input.phone.trim().slice(0, 30);
  if (input.address?.trim()) payload.address = input.address.trim().slice(0, 200);

  try {
    await setDoc(doc(db, 'shops', shopId), payload);
    await updateUserPreferences(uid, { activeShopId: shopId });
    return {
      id: shopId,
      ownerId: uid,
      name: payload.name as string,
      category: payload.category as string,
      city: payload.city as string,
      phone: payload.phone as string | undefined,
      address: payload.address as string | undefined,
      currency: 'PKR',
      taxRate: payload.taxRate as number,
      isDemo: payload.isDemo as boolean,
      plan: 'free',
      planStatus: 'active',
      aiQueriesUsed: 0,
      aiQueriesMonth: currentMonth,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateShopProfile(
  shopId: string,
  input: { name: string; category: string; city: string; phone?: string; address?: string; taxRate: number }
): Promise<void> {
  const path = `shops/${shopId}`;
  const patch: Record<string, unknown> = {
    name: input.name.trim().slice(0, 100),
    category: input.category.trim().slice(0, 60),
    city: input.city.trim().slice(0, 60),
    taxRate: Math.min(30, Math.max(0, Number(input.taxRate) || 0)),
    updatedAt: serverTimestamp(),
  };
  if (input.phone !== undefined) patch.phone = input.phone.trim().slice(0, 30);
  if (input.address !== undefined) patch.address = input.address.trim().slice(0, 200);
  try {
    await updateDoc(doc(db, 'shops', shopId), patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function cancelPlanToFree(shopId: string): Promise<void> {
  const path = `shops/${shopId}`;
  try {
    await updateDoc(doc(db, 'shops', shopId), {
      plan: 'free',
      planStatus: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function submitUpgradeRequest(input: {
  shopId: string;
  ownerId: string;
  ownerEmail: string;
  shopName: string;
  requestedPlan: 'starter' | 'business' | 'pro';
  amountPkr: number;
  senderAccount: string;
  transactionId: string;
  notes?: string;
}): Promise<UpgradeRequest> {
  const requestId = sanitizeId('upg');
  const path = `upgradeRequests/${requestId}`;
  const docData: Record<string, unknown> = {
    shopId: input.shopId,
    ownerId: input.ownerId,
    ownerEmail: input.ownerEmail.trim().slice(0, 200),
    shopName: input.shopName.trim().slice(0, 100),
    requestedPlan: input.requestedPlan,
    amountPkr: Math.round(input.amountPkr),
    paymentMethod: 'easypaisa',
    senderAccount: input.senderAccount.trim().slice(0, 40),
    transactionId: input.transactionId.trim().slice(0, 60),
    status: 'pending',
  };
  if (input.notes?.trim()) {
    docData.notes = input.notes.trim().slice(0, 250);
  }
  try {
    await setDoc(doc(db, 'upgradeRequests', requestId), {
      ...docData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: requestId,
      shopId: input.shopId,
      ownerId: input.ownerId,
      ownerEmail: docData.ownerEmail as string,
      shopName: docData.shopName as string,
      requestedPlan: input.requestedPlan,
      amountPkr: docData.amountPkr as number,
      paymentMethod: 'easypaisa',
      senderAccount: docData.senderAccount as string,
      transactionId: docData.transactionId as string,
      notes: docData.notes as string | undefined,
      status: 'pending',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listMyUpgradeRequests(uid: string): Promise<UpgradeRequest[]> {
  const path = 'upgradeRequests';
  try {
    const q = query(
      collection(db, 'upgradeRequests'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<UpgradeRequest, 'id'>) }))
      .reverse();
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listAllUpgradeRequests(): Promise<UpgradeRequest[]> {
  const path = 'upgradeRequests';
  try {
    const q = query(collection(db, 'upgradeRequests'), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<UpgradeRequest, 'id'>) }))
      .sort((a, b) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (b.status === 'pending' && a.status !== 'pending') return 1;
        return 0;
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function reviewUpgradeRequest(
  req: UpgradeRequest,
  decision: 'approved' | 'rejected',
  adminEmail: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'upgradeRequests', req.id), {
    status: decision,
    reviewedBy: adminEmail.slice(0, 200),
    updatedAt: serverTimestamp(),
  });
  if (decision === 'approved') {
    batch.update(doc(db, 'shops', req.shopId), {
      plan: req.requestedPlan,
      planStatus: 'active',
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `upgradeRequests/${req.id}`);
  }
}

export async function incrementShopAiUsage(
  shopId: string,
  currentUsed: number,
  currentMonth: string
): Promise<{ aiQueriesUsed: number; aiQueriesMonth: string }> {
  const thisMonth = getCurrentMonthPKT();
  const nextUsed = currentMonth === thisMonth ? currentUsed + 1 : 1;
  const path = `shops/${shopId}`;
  try {
    await updateDoc(doc(db, 'shops', shopId), {
      aiQueriesUsed: nextUsed,
      aiQueriesMonth: thisMonth,
      updatedAt: serverTimestamp(),
    });
    return { aiQueriesUsed: nextUsed, aiQueriesMonth: thisMonth };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteShopDoc(shopId: string): Promise<void> {
  const path = `shops/${shopId}`;
  try {
    await deleteDoc(doc(db, 'shops', shopId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Products ---
export async function listProducts(shopId: string, uid: string): Promise<Product[]> {
  const path = `shops/${shopId}/products`;
  try {
    const q = query(
      collection(db, 'shops', shopId, 'products'),
      where('ownerId', '==', uid),
      where('shopId', '==', shopId),
      limit(500)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createProduct(
  shopId: string,
  uid: string,
  input: {
    name: string;
    sku: string;
    category: string;
    purchasePrice: number;
    sellingPrice: number;
    stockQty: number;
    lowStockThreshold: number;
    unit: ProductUnit;
  }
): Promise<Product> {
  const productId = sanitizeId('prod');
  const path = `shops/${shopId}/products/${productId}`;
  const docData = {
    shopId,
    ownerId: uid,
    name: input.name.trim().slice(0, 120),
    sku: input.sku.trim().toUpperCase().slice(0, 40),
    category: input.category.trim().slice(0, 60),
    purchasePrice: Math.max(0, roundMoney(input.purchasePrice)),
    sellingPrice: Math.max(0, roundMoney(input.sellingPrice)),
    stockQty: Math.max(0, Math.floor(input.stockQty)),
    lowStockThreshold: Math.max(0, Math.floor(input.lowStockThreshold)),
    unit: input.unit,
  };
  try {
    await setDoc(doc(db, 'shops', shopId, 'products', productId), {
      ...docData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: productId, ...docData };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateProduct(
  shopId: string,
  productId: string,
  input: {
    name: string;
    sku: string;
    category: string;
    purchasePrice: number;
    sellingPrice: number;
    stockQty: number;
    lowStockThreshold: number;
    unit: ProductUnit;
  }
): Promise<void> {
  const path = `shops/${shopId}/products/${productId}`;
  try {
    await updateDoc(doc(db, 'shops', shopId, 'products', productId), {
      name: input.name.trim().slice(0, 120),
      sku: input.sku.trim().toUpperCase().slice(0, 40),
      category: input.category.trim().slice(0, 60),
      purchasePrice: Math.max(0, roundMoney(input.purchasePrice)),
      sellingPrice: Math.max(0, roundMoney(input.sellingPrice)),
      stockQty: Math.max(0, Math.floor(input.stockQty)),
      lowStockThreshold: Math.max(0, Math.floor(input.lowStockThreshold)),
      unit: input.unit,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function restockProduct(shopId: string, productId: string, newQty: number): Promise<void> {
  const path = `shops/${shopId}/products/${productId}`;
  try {
    await updateDoc(doc(db, 'shops', shopId, 'products', productId), {
      stockQty: Math.max(0, Math.floor(newQty)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(shopId: string, productId: string): Promise<void> {
  const path = `shops/${shopId}/products/${productId}`;
  try {
    await deleteDoc(doc(db, 'shops', shopId, 'products', productId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Sales (Atomic Transaction with Server-Validated Totals) ---
export async function commitValidatedSale(
  shopId: string,
  uid: string,
  validated: ValidatedSalePayload
): Promise<{ sale: Sale; items: SaleItem[] }> {
  const saleId = sanitizeId('sale');
  const saleRef = doc(db, 'shops', shopId, 'sales', saleId);
  const path = `shops/${shopId}/sales/${saleId}`;

  try {
    await runTransaction(db, async (tx) => {
      // Read all involved product docs first (Firestore transaction requirement)
      const productSnaps = await Promise.all(
        validated.items.map((item) => tx.get(doc(db, 'shops', shopId, 'products', item.productId)))
      );

      for (let i = 0; i < validated.items.length; i++) {
        const snap = productSnaps[i];
        const line = validated.items[i];
        if (!snap.exists()) {
          throw new Error(`Product no longer exists: ${line.productName}`);
        }
        const currentStock = Number(snap.data().stockQty ?? 0);
        if (currentStock < line.quantity) {
          throw new Error(
            `Insufficient stock for ${line.productName}. Available: ${currentStock}, Requested: ${line.quantity}.`
          );
        }
      }

      // Build sale header doc
      const saleHeader: Record<string, unknown> = {
        shopId,
        ownerId: uid,
        invoiceNumber: validated.invoiceNumber,
        paymentMethod: validated.paymentMethod,
        subtotal: validated.subtotal,
        discountAmount: validated.discountAmount,
        taxRate: validated.taxRate,
        taxAmount: validated.taxAmount,
        totalAmount: validated.totalAmount,
        totalCost: validated.totalCost,
        grossProfit: validated.grossProfit,
        amountPaid: validated.amountPaid,
        changeGiven: validated.changeGiven,
        itemCount: validated.itemCount,
        topItemName: validated.topItemName,
        saleDate: validated.saleDate,
        saleMonth: validated.saleMonth,
        status: 'completed',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (validated.customerName) saleHeader.customerName = validated.customerName;
      if (validated.customerPhone) saleHeader.customerPhone = validated.customerPhone;

      tx.set(saleRef, saleHeader);

      // Write line items subcollection & deduct stock atomically
      for (let i = 0; i < validated.items.length; i++) {
        const line = validated.items[i];
        const snap = productSnaps[i];
        const currentStock = Number(snap.data()!.stockQty ?? 0);
        const itemId = sanitizeId('item');
        const itemRef = doc(db, 'shops', shopId, 'sales', saleId, 'items', itemId);

        tx.set(itemRef, {
          shopId,
          ownerId: uid,
          saleId,
          productId: line.productId,
          productName: line.productName,
          sku: line.sku,
          quantity: line.quantity,
          unitCost: line.unitCost,
          unitPrice: line.unitPrice,
          lineTotal: line.lineTotal,
          lineCost: line.lineCost,
          lineProfit: line.lineProfit,
          saleDate: validated.saleDate,
          saleMonth: validated.saleMonth,
        });

        tx.update(doc(db, 'shops', shopId, 'products', line.productId), {
          stockQty: Math.max(0, currentStock - line.quantity),
          updatedAt: serverTimestamp(),
        });
      }
    });

    const sale: Sale = {
      id: saleId,
      shopId,
      ownerId: uid,
      invoiceNumber: validated.invoiceNumber,
      customerName: validated.customerName,
      customerPhone: validated.customerPhone,
      paymentMethod: validated.paymentMethod,
      subtotal: validated.subtotal,
      discountAmount: validated.discountAmount,
      taxRate: validated.taxRate,
      taxAmount: validated.taxAmount,
      totalAmount: validated.totalAmount,
      totalCost: validated.totalCost,
      grossProfit: validated.grossProfit,
      amountPaid: validated.amountPaid,
      changeGiven: validated.changeGiven,
      itemCount: validated.itemCount,
      topItemName: validated.topItemName,
      saleDate: validated.saleDate,
      saleMonth: validated.saleMonth,
      status: 'completed',
    };

    const items: SaleItem[] = validated.items.map((line, idx) => ({
      id: `local_${idx}`,
      shopId,
      ownerId: uid,
      saleId,
      productId: line.productId,
      productName: line.productName,
      sku: line.sku,
      quantity: line.quantity,
      unitCost: line.unitCost,
      unitPrice: line.unitPrice,
      lineTotal: line.lineTotal,
      lineCost: line.lineCost,
      lineProfit: line.lineProfit,
      saleDate: validated.saleDate,
      saleMonth: validated.saleMonth,
    }));

    return { sale, items };
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Insufficient stock') || err.message.includes('no longer exists'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function listSales(shopId: string, uid: string): Promise<Sale[]> {
  const path = `shops/${shopId}/sales`;
  try {
    const q = query(
      collection(db, 'shops', shopId, 'sales'),
      where('ownerId', '==', uid),
      where('shopId', '==', shopId),
      limit(300)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Sale, 'id'>) }))
      .sort((a, b) => {
        if (b.saleDate !== a.saleDate) return b.saleDate.localeCompare(a.saleDate);
        return b.invoiceNumber.localeCompare(a.invoiceNumber);
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listSaleItems(
  shopId: string,
  uid: string,
  saleId: string
): Promise<SaleItem[]> {
  const path = `shops/${shopId}/sales/${saleId}/items`;
  try {
    const q = query(
      collection(db, 'shops', shopId, 'sales', saleId, 'items'),
      where('ownerId', '==', uid),
      where('shopId', '==', shopId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SaleItem, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function voidSale(shopId: string, saleId: string): Promise<void> {
  const path = `shops/${shopId}/sales/${saleId}`;
  try {
    await updateDoc(doc(db, 'shops', shopId, 'sales', saleId), {
      status: 'voided',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Expenses ---
export async function listExpenses(shopId: string, uid: string): Promise<Expense[]> {
  const path = `shops/${shopId}/expenses`;
  try {
    const q = query(
      collection(db, 'shops', shopId, 'expenses'),
      where('ownerId', '==', uid),
      where('shopId', '==', shopId),
      limit(300)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Expense, 'id'>) }))
      .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createExpense(
  shopId: string,
  uid: string,
  input: {
    title: string;
    category: ExpenseCategory;
    amount: number;
    paymentMethod: PaymentMethod;
    expenseDate: string;
    expenseMonth: string;
    notes?: string;
  }
): Promise<Expense> {
  const expenseId = sanitizeId('exp');
  const path = `shops/${shopId}/expenses/${expenseId}`;
  const docData: Record<string, unknown> = {
    shopId,
    ownerId: uid,
    title: input.title.trim().slice(0, 120),
    category: input.category,
    amount: Math.max(1, roundMoney(input.amount)),
    paymentMethod: input.paymentMethod,
    expenseDate: input.expenseDate,
    expenseMonth: input.expenseMonth,
  };
  if (input.notes?.trim()) docData.notes = input.notes.trim().slice(0, 300);
  try {
    await setDoc(doc(db, 'shops', shopId, 'expenses', expenseId), {
      ...docData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: expenseId, ...(docData as Omit<Expense, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateExpense(
  shopId: string,
  expenseId: string,
  input: {
    title: string;
    category: ExpenseCategory;
    amount: number;
    paymentMethod: PaymentMethod;
    expenseDate: string;
    expenseMonth: string;
    notes?: string;
  }
): Promise<void> {
  const path = `shops/${shopId}/expenses/${expenseId}`;
  try {
    await updateDoc(doc(db, 'shops', shopId, 'expenses', expenseId), {
      title: input.title.trim().slice(0, 120),
      category: input.category,
      amount: Math.max(1, roundMoney(input.amount)),
      paymentMethod: input.paymentMethod,
      expenseDate: input.expenseDate,
      expenseMonth: input.expenseMonth,
      notes: input.notes?.trim().slice(0, 300) ?? '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteExpense(shopId: string, expenseId: string): Promise<void> {
  const path = `shops/${shopId}/expenses/${expenseId}`;
  try {
    await deleteDoc(doc(db, 'shops', shopId, 'expenses', expenseId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- AI Logs ---
export async function listAiLogs(shopId: string, uid: string): Promise<AiLog[]> {
  const path = `shops/${shopId}/aiLogs`;
  try {
    const q = query(
      collection(db, 'shops', shopId, 'aiLogs'),
      where('ownerId', '==', uid),
      where('shopId', '==', shopId),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AiLog, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveAiLog(
  shopId: string,
  uid: string,
  input: { question: string; answer: string; language: Language }
): Promise<AiLog> {
  const logId = sanitizeId('ai');
  const path = `shops/${shopId}/aiLogs/${logId}`;
  const docData = {
    shopId,
    ownerId: uid,
    question: input.question.trim().slice(0, 500),
    answer: input.answer.trim().slice(0, 6000),
    language: input.language,
  };
  try {
    await setDoc(doc(db, 'shops', shopId, 'aiLogs', logId), {
      ...docData,
      createdAt: serverTimestamp(),
    });
    return { id: logId, ...docData, createdAt: new Date().toISOString() };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteAiLog(shopId: string, logId: string): Promise<void> {
  const path = `shops/${shopId}/aiLogs/${logId}`;
  try {
    await deleteDoc(doc(db, 'shops', shopId, 'aiLogs', logId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Explicit User-Triggered Demo Shop Creation (Strictly isolated & labelled isDemo: true) ---
export async function createDemoShopWithSampleData(uid: string): Promise<Shop> {
  const shop = await createShop(uid, {
    name: 'Demo Shop — Crescent Mart Lahore',
    category: 'Grocery & General Store',
    city: 'Lahore',
    phone: '0300-5550199',
    address: 'Block K, Gulberg II, Lahore',
    taxRate: 0,
    isDemo: true,
  });

  const batch = writeBatch(db);
  const sampleProducts: Array<{
    id: string;
    name: string;
    sku: string;
    category: string;
    purchasePrice: number;
    sellingPrice: number;
    stockQty: number;
    lowStockThreshold: number;
    unit: ProductUnit;
  }> = [
    { id: 'demo_p1', name: 'Tapal Danedar Tea 900g', sku: 'TPL-900', category: 'Beverages', purchasePrice: 1320, sellingPrice: 1550, stockQty: 18, lowStockThreshold: 8, unit: 'pack' },
    { id: 'demo_p2', name: 'Guard Super Kernel Basmati 5kg', sku: 'GRD-5KG', category: 'Staples', purchasePrice: 1850, sellingPrice: 2150, stockQty: 4, lowStockThreshold: 6, unit: 'pack' },
    { id: 'demo_p3', name: 'Dalda Cooking Oil 1L Pouch', sku: 'DLD-1LP', category: 'Cooking Oil', purchasePrice: 495, sellingPrice: 560, stockQty: 32, lowStockThreshold: 12, unit: 'liter' },
    { id: 'demo_p4', name: 'Olpers Full Cream Milk 1L', sku: 'OLP-1L', category: 'Dairy', purchasePrice: 255, sellingPrice: 295, stockQty: 6, lowStockThreshold: 15, unit: 'liter' },
    { id: 'demo_p5', name: 'Shan Bombay Biryani Masala 60g', sku: 'SHN-BRY', category: 'Spices', purchasePrice: 105, sellingPrice: 135, stockQty: 45, lowStockThreshold: 15, unit: 'box' },
    { id: 'demo_p6', name: 'Surf Excel Matic 1kg', sku: 'SFX-1KG', category: 'Household', purchasePrice: 560, sellingPrice: 660, stockQty: 2, lowStockThreshold: 6, unit: 'pack' },
    { id: 'demo_p7', name: 'National Tomato Ketchup 800g', sku: 'NTL-KTC', category: 'Condiments', purchasePrice: 380, sellingPrice: 450, stockQty: 14, lowStockThreshold: 5, unit: 'pack' },
    { id: 'demo_p8', name: 'Nestle Everyday Tea Whitener 850g', sku: 'NST-EVD', category: 'Dairy', purchasePrice: 1280, sellingPrice: 1460, stockQty: 9, lowStockThreshold: 5, unit: 'pack' },
  ];

  for (const p of sampleProducts) {
    batch.set(doc(db, 'shops', shop.id, 'products', p.id), {
      shopId: shop.id,
      ownerId: uid,
      name: p.name,
      sku: p.sku,
      category: p.category,
      purchasePrice: p.purchasePrice,
      sellingPrice: p.sellingPrice,
      stockQty: p.stockQty,
      lowStockThreshold: p.lowStockThreshold,
      unit: p.unit,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // Sample sales spanning today, this week, and last month so charts & AI comparisons work immediately
  const today = getTodayPKT();
  const sampleSales: Array<{
    id: string;
    daysAgo: number;
    method: PaymentMethod;
    invoice: string;
    items: Array<{ pIdx: number; qty: number }>;
    customer?: string;
  }> = [
    { id: 'demo_s1', daysAgo: 0, method: 'jazzcash', invoice: 'INV-DEMO-1006', customer: 'Usman Tariq', items: [{ pIdx: 0, qty: 2 }, { pIdx: 2, qty: 3 }] },
    { id: 'demo_s2', daysAgo: 0, method: 'cash', invoice: 'INV-DEMO-1005', items: [{ pIdx: 1, qty: 2 }, { pIdx: 4, qty: 5 }] },
    { id: 'demo_s3', daysAgo: 2, method: 'easypaisa', invoice: 'INV-DEMO-1004', customer: 'Ayesha Siddiqui', items: [{ pIdx: 3, qty: 6 }, { pIdx: 7, qty: 2 }] },
    { id: 'demo_s4', daysAgo: 5, method: 'cash', invoice: 'INV-DEMO-1003', items: [{ pIdx: 5, qty: 4 }, { pIdx: 2, qty: 5 }] },
    { id: 'demo_s5', daysAgo: 10, method: 'bank_transfer', invoice: 'INV-DEMO-1002', customer: 'Bilal Hardware', items: [{ pIdx: 0, qty: 3 }, { pIdx: 6, qty: 4 }] },
    { id: 'demo_s6', daysAgo: 32, method: 'cash', invoice: 'INV-DEMO-1001', items: [{ pIdx: 1, qty: 3 }, { pIdx: 3, qty: 8 }] },
  ];

  for (const s of sampleSales) {
    const saleDate = s.daysAgo === 0 ? today : getDateDaysAgoPKT(s.daysAgo);
    const saleMonth = saleDate.slice(0, 7);
    let subtotal = 0;
    let totalCost = 0;
    let itemCount = 0;
    let topItemName = sampleProducts[s.items[0].pIdx].name;
    let maxLine = 0;

    s.items.forEach((it, idx) => {
      const p = sampleProducts[it.pIdx];
      const lineTotal = roundMoney(p.sellingPrice * it.qty);
      const lineCost = roundMoney(p.purchasePrice * it.qty);
      const lineProfit = roundMoney(lineTotal - lineCost);
      subtotal += lineTotal;
      totalCost += lineCost;
      itemCount += it.qty;
      if (lineTotal > maxLine) {
        maxLine = lineTotal;
        topItemName = p.name;
      }

      batch.set(doc(db, 'shops', shop.id, 'sales', s.id, 'items', `it_${idx}`), {
        shopId: shop.id,
        ownerId: uid,
        saleId: s.id,
        productId: p.id,
        productName: p.name,
        sku: p.sku,
        quantity: it.qty,
        unitCost: p.purchasePrice,
        unitPrice: p.sellingPrice,
        lineTotal,
        lineCost,
        lineProfit,
        saleDate,
        saleMonth,
      });
    });

    const saleHeader: Record<string, unknown> = {
      shopId: shop.id,
      ownerId: uid,
      invoiceNumber: s.invoice,
      paymentMethod: s.method,
      subtotal,
      discountAmount: 0,
      taxRate: 0,
      taxAmount: 0,
      totalAmount: subtotal,
      totalCost,
      grossProfit: roundMoney(subtotal - totalCost),
      amountPaid: subtotal,
      changeGiven: 0,
      itemCount,
      topItemName,
      saleDate,
      saleMonth,
      status: 'completed',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (s.customer) saleHeader.customerName = s.customer;
    batch.set(doc(db, 'shops', shop.id, 'sales', s.id), saleHeader);
  }

  // Sample expenses
  const sampleExpenses: Array<{ id: string; title: string; category: ExpenseCategory; amount: number; daysAgo: number; method: PaymentMethod }> = [
    { id: 'demo_e1', title: 'LESCO Electricity Bill', category: 'electricity', amount: 14500, daysAgo: 0, method: 'bank_transfer' },
    { id: 'demo_e2', title: 'Shop Monthly Rent', category: 'rent', amount: 45000, daysAgo: 6, method: 'bank_transfer' },
    { id: 'demo_e3', title: 'Shopping Bags & Thermal Rolls', category: 'supplies', amount: 3200, daysAgo: 3, method: 'cash' },
    { id: 'demo_e4', title: 'Rider Fuel & Delivery', category: 'transport', amount: 2400, daysAgo: 1, method: 'easypaisa' },
  ];

  for (const e of sampleExpenses) {
    const expenseDate = e.daysAgo === 0 ? today : getDateDaysAgoPKT(e.daysAgo);
    batch.set(doc(db, 'shops', shop.id, 'expenses', e.id), {
      shopId: shop.id,
      ownerId: uid,
      title: e.title,
      category: e.category,
      amount: e.amount,
      paymentMethod: e.method,
      expenseDate,
      expenseMonth: expenseDate.slice(0, 7),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return shop;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `shops/${shop.id}`);
  }
}
