const prisma = require('../utils/prisma');
const { generateDiscountCode, slugify, interpolateTemplate } = require('../utils/helpers');
const { generateExcelFile, generateOrderPdf, generateZipArchive } = require('./export.service');

const DEFAULT_ORDER_STATUSES = [
  { name: 'Draft', slug: 'draft', sortOrder: 1, isInternal: true, triggersProduction: false, color: '#94a3b8' },
  { name: 'Paid', slug: 'paid', sortOrder: 2, isInternal: false, triggersProduction: false, color: '#22c55e' },
  { name: 'Ready For Production', slug: 'ready-for-production', sortOrder: 3, isInternal: false, triggersProduction: true, color: '#f59e0b' },
  { name: 'Sent To Manufacturer', slug: 'sent-to-manufacturer', sortOrder: 4, isInternal: true, triggersProduction: false, color: '#6366f1' },
  { name: 'In Production', slug: 'in-production', sortOrder: 5, isInternal: true, triggersProduction: false, color: '#8b5cf6' },
  { name: 'Shipped', slug: 'shipped', sortOrder: 6, isInternal: false, triggersProduction: false, color: '#0ea5e9' },
  { name: 'Delivered', slug: 'delivered', sortOrder: 7, isInternal: false, triggersProduction: false, color: '#10b981' },
  { name: 'Completed', slug: 'completed', sortOrder: 8, isInternal: false, triggersProduction: false, color: '#059669' },
];

const DEFAULT_EXCEL_COLUMNS = [
  { fieldKey: 'orderNumber', headerLabel: 'Order nr', sortOrder: 1 },
  { fieldKey: 'supplierCategory', headerLabel: 'Supplier Category', sortOrder: 1.5 },
  { fieldKey: 'static:1', headerLabel: 'PAX', sortOrder: 2 }, // PAX remains static 1
  { fieldKey: 'options.STØRRELSE.Vælg størrelse', headerLabel: 'Size', sortOrder: 3 },
  { fieldKey: 'options.KOKARDE.Roset farve', headerLabel: 'Rosette Color', sortOrder: 4 },
  { fieldKey: 'options.KOKARDE.Type', headerLabel: 'Cockade Insignia', sortOrder: 5 },
  { fieldKey: 'options.KOKARDE.Emblem', headerLabel: 'Emblem Color', sortOrder: 6 },
  { fieldKey: 'options.KOKARDE.Kokarde', headerLabel: 'Cockade Style', sortOrder: 7 },
  { fieldKey: 'options.BRODERI.Navne broderi', headerLabel: 'Back Embroidery Name', sortOrder: 8 },
  { fieldKey: 'options.BRODERI.Broderifarve', headerLabel: 'Back Embroidery Color', sortOrder: 9 },
  { fieldKey: 'options.UDDANNELSESBÅND.Broderi foran', headerLabel: 'Front Embroidery Name', sortOrder: 10 },
  { fieldKey: 'options.UDDANNELSESBÅND.Broderi farve', headerLabel: 'Front Embroidery Color', sortOrder: 11 },
  { fieldKey: 'options.BRODERI.Skolebroderi', headerLabel: 'School Embroidery Text', sortOrder: 12 },
  { fieldKey: 'options.BRODERI.Skolebroderi farve', headerLabel: 'School Embroidery Color', sortOrder: 13 },
  { fieldKey: 'options.BETRÆK.Farve', headerLabel: 'Cover Color', sortOrder: 14 },
  { fieldKey: 'options.BRODERI.Top broderi', headerLabel: 'Top Embroidery', sortOrder: 15 },
  { fieldKey: 'options.BRODERI.Top broderi farve', headerLabel: 'Top Embroidery Color', sortOrder: 15.5 },
  { fieldKey: 'options.BETRÆK.Topkant', headerLabel: 'Top Edging', sortOrder: 16 },
  { fieldKey: 'options.BETRÆK.Kantbånd', headerLabel: 'Edge Ribbon', sortOrder: 17 },
  { fieldKey: 'options.BETRÆK.Stjerner', headerLabel: 'Stars', sortOrder: 18 },
  { fieldKey: 'options.BETRÆK.Stjerner farve', headerLabel: 'Stars Color', sortOrder: 18.5 },
  { fieldKey: 'options.BETRÆK.Flagbånd', headerLabel: 'Flag Ribbon', sortOrder: 19 },
  { fieldKey: 'options.FOER.Svederem', headerLabel: 'Sweatband Material', sortOrder: 20 },
  { fieldKey: 'options.FOER.Farve', headerLabel: 'Inner Lining Color', sortOrder: 21 },
  { fieldKey: 'options.FOER.Sløjfe', headerLabel: 'Bow Color', sortOrder: 22 },
  { fieldKey: 'options.FOER.Foer', headerLabel: 'Lining Material', sortOrder: 23 },
  { fieldKey: 'options.FOER.Type', headerLabel: 'Lining Type', sortOrder: 24 },
  { fieldKey: 'options.UDDANNELSESBÅND.Hagerem', headerLabel: 'Chinstrap', sortOrder: 25 },
  { fieldKey: 'options.UDDANNELSESBÅND.Knap farve', headerLabel: 'Button Color', sortOrder: 26 },
  { fieldKey: 'options.SKYGGE.Type', headerLabel: 'Brim Type', sortOrder: 27 },
  { fieldKey: 'options.SKYGGE.Materiale', headerLabel: 'Brim edge', sortOrder: 28 },
  { fieldKey: 'options.SKYGGE.Skyggebånd', headerLabel: 'Shadow Band', sortOrder: 29 },
  { fieldKey: 'options.SKYGGE.Laserengravering', headerLabel: 'Laserengravering', sortOrder: 29.5 },
  { fieldKey: 'options.SKYGGE.Skyggegravering Line 1', headerLabel: 'Line 1', sortOrder: 30 },
  { fieldKey: 'options.SKYGGE.Skyggegravering Line 2', headerLabel: 'Line 2', sortOrder: 31 },
  { fieldKey: 'options.SKYGGE.Skyggegravering Line 3', headerLabel: 'Line 3', sortOrder: 32 },
  { fieldKey: 'options.TILBEHØR.Silkepude', headerLabel: 'Silk Cushion', sortOrder: 33 },
  { fieldKey: 'options.TILBEHØR.Hueæske', headerLabel: 'Cap Box', sortOrder: 34 },
  { fieldKey: 'options.UDDANNELSESBÅND.Huebånd', headerLabel: 'Band Pattern', sortOrder: 35 },
  { fieldKey: 'options.UDDANNELSESBÅND.Materiale', headerLabel: 'Band Material', sortOrder: 36 },
];

const DEFAULT_EMAIL_TEMPLATES = [
  {
    key: 'customer_confirmation',
    subject: 'Your Graduation Cap Order Confirmation - {{orderNumber}}',
    body: `Dear {{customerName}},

Thank you for your order! Your graduation cap design has been received.

Order Number: {{orderNumber}}
Total: {{totalPrice}} {{currency}}

Your cap design images (Front, Back, Top, Bottom) are attached to this email.

Best regards,
StudentLife Team`,
  },
  {
    key: 'manufacturer_production',
    subject: 'Weekly Production Batch - {{orderCount}} Orders',
    body: `Hello,

Please find attached this week's production batch containing {{orderCount}} graduation cap orders.

Excel file and individual PDFs are included.

Best regards,
StudentLife Production`,
  },
];



const normalizePhone = (p, defaultCountryCode = '45') => {
  if (!p) return null;
  // Strip all non-digit characters
  let digits = String(p).replace(/\D/g, '');
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }
  if (digits.length === 8) {
    digits = `${defaultCountryCode}${digits}`;
  }
  return digits || null;
};

// Check if two phone strings refer to the same number (with/without country code)
const phonesMatch = (a, b) => {
  if (!a || !b) return false;
  const da = normalizePhone(a);
  const db = normalizePhone(b);
  if (!da || !db) return false;
  // Match if one ends with the other (handles +45xxxxxxxx vs xxxxxxxx)
  return da === db || da.endsWith(db) || db.endsWith(da);
};

const upsertCustomerFromOrder = async (customerDetails, email) => {
  const name = `${customerDetails?.firstName || ''} ${customerDetails?.lastName || ''}`.trim() || customerDetails?.name || 'Customer';
  const countryCode = (customerDetails?.countryCode || '45').replace(/\D/g, '') || '45';
  let rawPhone = customerDetails?.phone || null;
  if (rawPhone && customerDetails?.countryCode) {
    const cleanRaw = rawPhone.replace(/\D/g, '');
    if (cleanRaw.length === 8) {
      rawPhone = `${countryCode}${cleanRaw}`;
    }
  }
  const phone = normalizePhone(rawPhone, countryCode);

  // 1. Try to find by email first
  let customer = await prisma.customer.findUnique({ where: { email } });

  if (customer) {
    // Update name and phone (only set phone if not already set, or update if format improved)
    const updateData = { name };
    if (phone && !customer.phone) {
      updateData.phone = phone;
    } else if (phone && customer.phone && !phonesMatch(customer.phone, phone)) {
      // Phone changed - only update if the new phone doesn't belong to another customer
      const allWithPhone = await prisma.customer.findMany({ where: { phone: { not: null } } });
      const conflict = allWithPhone.find(c => c.id !== customer.id && phonesMatch(c.phone, phone));
      if (!conflict) {
        updateData.phone = phone;
      }
    } else if (phone && customer.phone && customer.phone.length === 8 && phone.length > 8) {
      // Upgrade customer phone to have full country code
      updateData.phone = phone;
    }
    customer = await prisma.customer.update({
      where: { id: customer.id },
      data: updateData,
    });
  } else if (phone) {
    // 2. No customer found by email. Check if phone already belongs to an existing customer
    const allWithPhone = await prisma.customer.findMany({ where: { phone: { not: null } } });
    const existingByPhone = allWithPhone.find(c => phonesMatch(c.phone, phone));

    if (existingByPhone) {
      // Update the existing customer's email/name/phone instead of creating a duplicate
      customer = await prisma.customer.update({
        where: { id: existingByPhone.id },
        data: { name, email, phone },
      });
    } else {
      // 3. Truly new customer - safe to create
      customer = await prisma.customer.create({
        data: {
          name,
          email,
          phone,
          school: customerDetails?.Skolenavn || null,
          orderEmailConsent: customerDetails?.orderEmailConsent !== false,
          smsMarketingConsent: !!customerDetails?.smsMarketingConsent,
          emailMarketingConsent: !!customerDetails?.emailMarketingConsent,
        },
      });
    }
  } else {
    // 4. No phone - just create by email (email is unique, already checked above)
    customer = await prisma.customer.create({
      data: {
        name,
        email,
        phone: null,
        school: customerDetails?.Skolenavn || null,
        orderEmailConsent: customerDetails?.orderEmailConsent !== false,
        smsMarketingConsent: !!customerDetails?.smsMarketingConsent,
        emailMarketingConsent: !!customerDetails?.emailMarketingConsent,
      },
    });
  }

  return customer;
};

const getStatusBySlug = async (slug) => {
  return prisma.orderStatus.findUnique({ where: { slug } });
};

const DEFAULT_DISCOUNT_DISABLED_MESSAGE = "Rabatkoder kan ikke kombineres med andre tilbud eller nedsatte priser.";

const getDiscountSettings = async () => {
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: 'discount_settings' }
    });
    if (setting && setting.value) {
      const parsed = typeof setting.value === 'string' ? JSON.parse(setting.value) : setting.value;
      return {
        isEnabled: parsed.isEnabled !== false,
        disabledMessage: parsed.disabledMessage || DEFAULT_DISCOUNT_DISABLED_MESSAGE
      };
    }
  } catch (err) {
    console.error('[Settings] Error fetching discount settings:', err.message);
  }
  return {
    isEnabled: true,
    disabledMessage: DEFAULT_DISCOUNT_DISABLED_MESSAGE
  };
};

const updateDiscountSettings = async ({ isEnabled, disabledMessage }) => {
  const payload = {
    isEnabled: isEnabled !== false,
    disabledMessage: (disabledMessage && String(disabledMessage).trim())
      ? String(disabledMessage).trim()
      : DEFAULT_DISCOUNT_DISABLED_MESSAGE
  };
  const stringVal = JSON.stringify(payload);
  await prisma.systemSetting.upsert({
    where: { key: 'discount_settings' },
    update: { value: stringVal },
    create: { key: 'discount_settings', value: stringVal }
  });
  return payload;
};

const applyDiscountCode = async (code, phone, orderTotal) => {
  const discountSettings = await getDiscountSettings();
  if (!discountSettings.isEnabled) {
    throw new Error(discountSettings.disabledMessage || DEFAULT_DISCOUNT_DISABLED_MESSAGE);
  }

  const discount = await prisma.discountCode.findUnique({ where: { code: code.toUpperCase() } });

  if (!discount || !discount.isActive) {
    throw new Error('Invalid discount code');
  }
  if (new Date() > discount.expiresAt) {
    throw new Error('Discount code has expired');
  }

  // Count existing non-cancelled orders using this discount code
  const orderCount = await prisma.order.count({
    where: {
      discountCodeId: discount.id,
      status: { not: 'CANCELLED' }
    }
  });

  if (discount.maxUses !== null && discount.maxUses !== undefined && discount.maxUses > 0) {
    if (orderCount >= discount.maxUses) {
      throw new Error('Discount code has reached its usage limit');
    }
  } else if (discount.usedAt) {
    throw new Error('Discount code already used');
  }

  const cleanPhone = (p) => p ? p.replace(/[^\d]/g, '') : '';
  const dPhone = cleanPhone(discount.phoneNumber);
  const cPhone = cleanPhone(phone);
  if (dPhone && cPhone && !dPhone.endsWith(cPhone) && !cPhone.endsWith(dPhone)) {
    throw new Error('Discount code not valid for this phone number');
  }

  // Check: Prevent the same phone number from applying THIS SPECIFIC discount code multiple times
  if (cPhone) {
    const customersWithPhone = await prisma.customer.findMany({
      where: { phone: { not: null } }
    });
    const matchingCustomerIds = customersWithPhone
      .filter(c => cleanPhone(c.phone).endsWith(cPhone) || cPhone.endsWith(cleanPhone(c.phone)))
      .map(c => c.id);

    if (matchingCustomerIds.length > 0) {
      const existingOrderWithDiscount = await prisma.order.findFirst({
        where: {
          customerId: { in: matchingCustomerIds },
          discountCodeId: discount.id,
          status: { not: 'CANCELLED' }
        }
      });
      if (existingOrderWithDiscount) {
        throw new Error('This discount code has already been used for this phone number');
      }
    }
  }

  let discountAmount = 0;
  if (discount.type === 'PERCENTAGE') {
    discountAmount = (orderTotal * discount.value) / 100;
  } else {
    discountAmount = Math.min(discount.value, orderTotal);
  }

  return { discount, discountAmount, finalPrice: Math.max(0, orderTotal - discountAmount) };
};

const createProductionBatch = async () => {
  // Find all active order statuses that trigger production
  const triggerStatuses = await prisma.orderStatus.findMany({
    where: { triggersProduction: true, isActive: true }
  });
  let triggerStatusIds = triggerStatuses.map(s => s.id);

  // Fallback to configured slug or 'ready-for-production' if no statuses have triggersProduction = true
  if (triggerStatusIds.length === 0) {
    const setting = await prisma.systemSetting.findUnique({ where: { key: 'production_status_slug' } });
    const slug = setting?.value?.slug || 'ready-for-production';
    const fallbackStatus = await prisma.orderStatus.findUnique({ where: { slug } });
    if (fallbackStatus) {
      triggerStatusIds = [fallbackStatus.id];
    }
  }

  if (triggerStatusIds.length === 0) {
    return null;
  }

  const orders = await prisma.order.findMany({
    where: { statusId: { in: triggerStatusIds }, productionBatchId: null },
    include: { discountCode: true, customer: true, orderStatus: true },
  });

  if (orders.length === 0) {
    return null;
  }

  const manufacturerSetting = await prisma.systemSetting.findUnique({ where: { key: 'manufacturer_email' } });
  const emailTemplate = await prisma.emailTemplate.findUnique({ where: { key: 'manufacturer_production' } });
  const columns = await prisma.excelColumnConfig.findMany();

  const batch = await prisma.productionBatch.create({
    data: {
      orderCount: orders.length,
      recipientEmail: manufacturerSetting?.value?.email || 'factory@studentlife.dk',
      emailSubject: interpolateTemplate(emailTemplate?.subject || 'Production Batch', { orderCount: orders.length }),
      emailBody: interpolateTemplate(emailTemplate?.body || '', { orderCount: orders.length }),
    },
  });

  const excel = await generateExcelFile(orders, columns, batch.id);
  const pdfFiles = [];
  for (const order of orders) {
    pdfFiles.push(await generateOrderPdf(order));
  }
  const zip = await generateZipArchive(pdfFiles, batch.id);

  await prisma.productionBatch.update({
    where: { id: batch.id },
    data: {
      excelFilePath: excel.filePath,
      zipFilePath: zip.filePath,
    },
  });

  await prisma.order.updateMany({
    where: { id: { in: orders.map((o) => o.id) } },
    data: { productionBatchId: batch.id },
  });

  return prisma.productionBatch.findUnique({
    where: { id: batch.id },
    include: { orders: true },
  });
};

const sendProductionBatch = async (batchId, adminUserId, overrides = {}) => {
  const batch = await prisma.productionBatch.findUnique({
    where: { id: batchId },
    include: { orders: true },
  });

  if (!batch) throw new Error('Batch not found');
  if (batch.status === 'SENT') throw new Error('Batch already sent');

  let sentStatus = null;
  if (overrides.targetStatusId) {
    sentStatus = await prisma.orderStatus.findUnique({ where: { id: parseInt(overrides.targetStatusId) } });
  }

  const { getTransporter } = require('../utils/mailer');
  const transporter = getTransporter();

  const recipient = overrides.recipientEmail || batch.recipientEmail;
  const subject = overrides.emailSubject || batch.emailSubject;
  const body = overrides.emailBody || batch.emailBody;

  const sendExcel = overrides.sendExcel !== undefined ? overrides.sendExcel : true;
  const sendZip = overrides.sendZip !== undefined ? overrides.sendZip : true;

  const attachments = [];
  const path = require('path');
  const fs = require('fs');

  if (sendExcel && batch.excelFilePath) {
    const excelFull = path.join(__dirname, '../../public', batch.excelFilePath.replace(/^\//, ''));
    if (fs.existsSync(excelFull)) {
      attachments.push({ filename: path.basename(excelFull), path: excelFull });
    }
  }
  if (sendZip && batch.zipFilePath) {
    const zipFull = path.join(__dirname, '../../public', batch.zipFilePath.replace(/^\//, ''));
    if (fs.existsSync(zipFull)) {
      attachments.push({ filename: path.basename(zipFull), path: zipFull });
    }
  }

  await transporter.sendMail({
    from: process.env.EMAIL_USER,
    to: recipient,
    subject,
    text: body,
    attachments,
  });

  if (sentStatus) {
    await prisma.order.updateMany({
      where: { productionBatchId: batchId },
      data: { statusId: sentStatus.id, status: sentStatus.name.toUpperCase().replace(/\s+/g, '_') },
    });
  }

  const fileNames = [batch.excelFilePath, batch.zipFilePath].filter(Boolean);

  await prisma.productionBatch.update({
    where: { id: batchId },
    data: {
      status: 'SENT',
      sentAt: new Date(),
      sentByUserId: adminUserId,
      recipientEmail: recipient,
      emailSubject: subject,
      emailBody: body,
    },
  });

  await prisma.productionDispatchLog.create({
    data: {
      batchId,
      adminUserId,
      orderCount: batch.orderCount,
      fileNames: JSON.stringify(fileNames),
    },
  });

  return prisma.productionBatch.findUnique({ where: { id: batchId } });
};

const sendCustomerStatusEmail = async (orderId, emailTemplateId) => {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { customer: true, orderStatus: true }
  });
  if (!order || !order.customerEmail) return;

  const template = await prisma.emailTemplate.findUnique({
    where: { id: emailTemplateId }
  });
  if (!template) return;

  const { getTransporter } = require('../utils/mailer');
  const transporter = getTransporter();

  let customerDetails = {};
  try {
    customerDetails = typeof order.customerDetails === 'string'
      ? JSON.parse(order.customerDetails)
      : (order.customerDetails || {});
  } catch (e) {
    customerDetails = {};
  }

  const customerName = `${customerDetails.firstName || ''} ${customerDetails.lastName || ''}`.trim()
    || order.customer?.name
    || customerDetails.name
    || order.customerEmail.split('@')[0];

  const trackingNumber = customerDetails?._gls?.trackingNumber || '';
  const trackingUrl = customerDetails?._gls?.trackingUrl || '';

  const replacements = {
    orderNumber: order.orderNumber || '',
    customerName,
    firstName: customerDetails.firstName || customerName,
    lastName: customerDetails.lastName || '',
    totalPrice: order.totalPrice ? order.totalPrice.toString() : '0',
    currency: order.currency || 'DKK',
    status: order.orderStatus?.name || order.status || '',
    trackingNumber,
    trackingUrl,
  };

  const subject = interpolateTemplate(template.subject || '', replacements);
  const body = interpolateTemplate(template.body || '', replacements);
  let htmlBody = body.includes('<') && body.includes('>') ? body : body.replace(/\n/g, '<br/>');

  if (trackingNumber && !String(template.body || '').includes('{{trackingNumber}}')) {
    htmlBody += `
      <div style="margin-top:20px; padding:16px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; font-family:Arial,sans-serif;">
        <p style="margin:0 0 6px 0; font-size:12px; color:#64748b; text-transform:uppercase; font-weight:bold;">GLS Trackingnummer</p>
        <p style="margin:0 0 12px 0; font-size:16px; font-weight:bold; color:#073f41; font-family:monospace;">${trackingNumber}</p>
        ${trackingUrl ? `<a href="${trackingUrl}" target="_blank" style="display:inline-block; background:#073f41; color:#ffffff; text-decoration:none; font-weight:bold; font-size:14px; padding:10px 20px; border-radius:6px;">Spor din pakke hos GLS</a>` : ''}
      </div>
    `;
  }

  try {
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: order.customerEmail,
      subject,
      text: trackingNumber && !body.includes(trackingNumber) ? `${body}\n\nGLS Trackingnummer: ${trackingNumber}\nSpor din pakke: ${trackingUrl}` : body,
      html: htmlBody,
      __logMeta: { orderNumber: order.orderNumber },
    });
    console.log(`[EMAIL] Successfully sent customer status email to ${order.customerEmail} for order ${order.orderNumber}`);
  } catch (error) {
    console.error('Failed to send customer status email:', error);
  }
};

const sendOrderEmail = async (to, subject, htmlBody, orderNumber = null) => {
  const { getTransporter } = require('../utils/mailer');
  const transporter = getTransporter();

  try {
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to,
      subject,
      html: htmlBody,
      __logMeta: orderNumber ? { orderNumber } : undefined,
    });
  } catch (error) {
    console.error('Failed to send order email:', error);
    throw error;
  }
};

const getDateFilterBounds = (filterParam, startDateStr, endDateStr) => {
  const activeFilter = filterParam || 'all';

  if (activeFilter === 'today') {
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1, 19, 0, 0, 0));
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
    return { start, end };
  }

  if (activeFilter === 'month' || activeFilter === 'this_month') {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    start.setHours(start.getHours() - 12);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    end.setHours(end.getHours() + 12);
    return { start, end };
  }

  if (activeFilter === 'custom' || startDateStr || endDateStr) {
    let start = null;
    let end = null;

    if (startDateStr) {
      if (typeof startDateStr === 'string' && startDateStr.includes('-')) {
        const parts = startDateStr.split('T')[0].split('-').map(Number);
        if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
          start = new Date(parts[0], parts[1] - 1, parts[2] - 1, 18, 0, 0, 0);
        }
      }
      if (!start) {
        start = new Date(startDateStr);
        start.setHours(start.getHours() - 12);
      }
    }

    if (endDateStr) {
      if (typeof endDateStr === 'string' && endDateStr.includes('-')) {
        const parts = endDateStr.split('T')[0].split('-').map(Number);
        if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
          end = new Date(parts[0], parts[1] - 1, parts[2] + 1, 6, 0, 0, 0);
        }
      }
      if (!end) {
        end = new Date(endDateStr);
        end.setHours(end.getHours() + 12);
      }
    }

    if (start || end) {
      return { start, end };
    }
  }

  return null;
};

const getDashboardStats = async (query = {}) => {
  const { filter, startDate, endDate } = query;

  let dateWhere = undefined;
  const bounds = getDateFilterBounds(filter, startDate, endDate);
  if (bounds) {
    const dateObj = {};
    if (bounds.start) dateObj.gte = bounds.start;
    if (bounds.end) dateObj.lte = bounds.end;
    dateWhere = { createdAt: dateObj };
  }

  const orderWhere = dateWhere ? { ...dateWhere } : {};
  const customerWhere = dateWhere ? { createdAt: dateWhere.createdAt } : {};
  const discountCodeWhere = dateWhere ? { usedAt: dateWhere.createdAt } : { usedAt: { not: null } };

  const triggerStatuses = await prisma.orderStatus.findMany({
    where: { triggersProduction: true, isActive: true }
  });
  let triggerStatusIds = triggerStatuses.map(s => s.id);
  if (triggerStatusIds.length === 0) {
    const productionSetting = await prisma.systemSetting.findUnique({ where: { key: 'production_status_slug' } });
    const slug = productionSetting?.value?.slug || 'ready-for-production';
    const fallbackStatus = await prisma.orderStatus.findUnique({ where: { slug } });
    if (fallbackStatus) {
      triggerStatusIds = [fallbackStatus.id];
    }
  }

  const [
    readyForProduction,
    totalOrders,
    installmentOrders,
    activeCampaigns,
    smsConsentCount,
    totalDiscountCodes,
    usedDiscountCodes,
    lastDispatch,
    revenueAgg,
    recentOrders,
    allStatuses,
    statusCountsRaw
  ] = await Promise.all([
    triggerStatusIds.length > 0
      ? prisma.order.count({ where: { ...orderWhere, statusId: { in: triggerStatusIds }, productionBatchId: null } })
      : 0,
    prisma.order.count({ where: orderWhere }),
    prisma.order.findMany({
      where: {
        ...orderWhere,
        OR: [
          { installmentPlanId: { not: null } },
          { installmentDetails: { not: null } }
        ]
      },
      include: { installmentPlan: true }
    }),
    prisma.smsCampaign.count({ where: { isActive: true } }),
    prisma.customer.count({ where: { ...customerWhere, smsMarketingConsent: true, smsOptOut: false } }),
    prisma.discountCode.count(),
    prisma.discountCode.count({ where: discountCodeWhere }),
    prisma.productionDispatchLog.findFirst({ orderBy: { sentAt: 'desc' }, include: { batch: true } }),
    prisma.order.aggregate({ _sum: { totalPrice: true }, where: orderWhere }),
    prisma.order.findMany({
      where: orderWhere,
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: { customer: true, orderStatus: true }
    }),
    prisma.orderStatus.findMany({ orderBy: { sortOrder: 'asc' } }),
    prisma.order.groupBy({
      by: ['statusId'],
      where: orderWhere,
      _count: { id: true }
    })
  ]);

  let installmentOrdersCount = installmentOrders.length;
  let installmentTotalValue = 0;
  let installmentDownPaymentPaid = 0;
  let installmentRatesTotal = 0;
  let installmentRatesPaid = 0;
  let installmentRemainingAmount = 0;
  let installmentTotalCollected = 0;

  installmentOrders.forEach(o => {
    let details = o.installmentDetails;
    if (typeof details === 'string') {
      try { details = JSON.parse(details); } catch (e) { }
    }
    details = details || {};

    const dp = Number(details.downPayment || details.downPaymentAmount || o.installmentPlan?.downPaymentAmount || 0);

    let rates = Array.isArray(details.installments) ? details.installments : [];
    rates = rates.filter(r => !r.label?.toLowerCase().includes('1. betaling') && !r.label?.toLowerCase().includes('down payment'));

    let rateTotal = 0;
    let ratePaid = 0;
    let rateRemaining = 0;

    rates.forEach(r => {
      const amt = Number(r.amount) || 0;
      rateTotal += amt;
      if (r.status === 'Paid') {
        ratePaid += amt;
      } else {
        rateRemaining += amt;
      }
    });

    if (rates.length === 0 && o.totalPrice > dp) {
      rateTotal = o.totalPrice - dp;
      rateRemaining = rateTotal;
    }

    const orderTotalPaid = dp + ratePaid;

    installmentTotalValue += o.totalPrice;
    installmentDownPaymentPaid += dp;
    installmentRatesTotal += rateTotal;
    installmentRatesPaid += ratePaid;
    installmentRemainingAmount += rateRemaining;
    installmentTotalCollected += orderTotalPaid;
  });

  const statusCounts = allStatuses.map(status => {
    const countMatch = statusCountsRaw.find(s => s.statusId === status.id);
    const count = countMatch ? countMatch._count.id : 0;
    const percentage = totalOrders > 0 ? Math.round((count / totalOrders) * 100) : 0;
    return {
      id: status.id,
      name: status.name,
      color: status.color,
      count,
      percentage
    };
  });

  return {
    readyForProduction,
    totalOrders,
    installmentOrdersCount,
    installmentTotalValue,
    installmentDownPaymentPaid,
    installmentRatesTotal,
    installmentRatesPaid,
    installmentRemainingAmount,
    installmentTotalCollected,
    installmentOrdersAmount: installmentTotalValue,
    activeCampaigns,
    smsConsentCount,
    totalDiscountCodes,
    usedDiscountCodes,
    unusedDiscountCodes: totalDiscountCodes - usedDiscountCodes,
    totalRevenue: revenueAgg._sum.totalPrice || 0,
    recentOrders: recentOrders.map(o => ({
      id: o.id,
      orderNumber: o.orderNumber,
      date: o.orderDate,
      customerName: o.customer?.name || o.customerEmail,
      price: o.totalPrice,
      status: o.orderStatus?.name || 'Pending',
      statusColor: o.orderStatus?.color || '#000'
    })),
    statusCounts,
    lastDispatch: lastDispatch
      ? { date: lastDispatch.sentAt, orderCount: lastDispatch.orderCount }
      : null,
  };
};

module.exports = {

  upsertCustomerFromOrder,
  getStatusBySlug,
  applyDiscountCode,
  getDiscountSettings,
  updateDiscountSettings,
  createProductionBatch,
  sendProductionBatch,
  getDashboardStats,
  generateDiscountCode,
  slugify,
  sendCustomerStatusEmail,
  sendOrderEmail,
};
