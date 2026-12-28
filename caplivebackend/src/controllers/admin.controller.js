const {
  getDashboardStats,
  createProductionBatch,
  sendProductionBatch,
  applyDiscountCode,
  getDiscountSettings,
  updateDiscountSettings,
} = require('../services/core.service');
const prisma = require('../utils/prisma');
const { slugify } = require('../utils/helpers');

// Dashboard
exports.getStats = async (req, res) => {
  try {
    const { filter, startDate, endDate } = req.query;
    const stats = await getDashboardStats({ filter, startDate, endDate });
    res.json(stats);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Customers
exports.getCustomers = async (req, res) => {
  try {
    const { page = 1, limit = 50, search = '' } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const where = search
      ? {
          OR: [
            { name: { contains: search } },
            { email: { contains: search } },
            { phone: { contains: search } },
          ],
        }
      : {};

    const [customers, totalCount] = await prisma.$transaction([
      prisma.customer.findMany({ where, skip, take: parseInt(limit), orderBy: { createdAt: 'desc' }, include: { _count: { select: { orders: true } } } }),
      prisma.customer.count({ where }),
    ]);

    res.json({ customers, pagination: { totalCount, totalPages: Math.ceil(totalCount / parseInt(limit)), currentPage: parseInt(page) } });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getCustomerById = async (req, res) => {
  try {
    const customer = await prisma.customer.findUnique({
      where: { id: parseInt(req.params.id) },
      include: { orders: { orderBy: { createdAt: 'desc' } }, discountCodes: true },
    });
    if (!customer) return res.status(404).json({ message: 'Customer not found' });
    res.json(customer);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateCustomer = async (req, res) => {
  try {
    const { name, email, phone, school, orderEmailConsent, smsMarketingConsent, emailMarketingConsent } = req.body;
    const customer = await prisma.customer.update({
      where: { id: parseInt(req.params.id) },
      data: { name, email, phone, school, orderEmailConsent, smsMarketingConsent, emailMarketingConsent }
    });
    res.json(customer);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteCustomer = async (req, res) => {
  try {
    const customerId = parseInt(req.params.id);
    if (!customerId || isNaN(customerId)) {
      return res.status(400).json({ message: 'Invalid customer ID' });
    }

    const customer = await prisma.customer.findUnique({
      where: { id: customerId }
    });

    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    await prisma.$transaction(async (tx) => {
      // 1. Delete SMS messages linked to this customer or their enrollments
      await tx.smsMessage.deleteMany({
        where: {
          OR: [
            { customerId },
            { enrollment: { customerId } }
          ]
        }
      });

      // 2. Delete SMS campaign enrollments
      await tx.smsCampaignEnrollment.deleteMany({
        where: { customerId }
      });

      // 3. Unlink discount codes
      await tx.discountCode.updateMany({
        where: { customerId },
        data: { customerId: null }
      });

      // 4. Unlink orders (preserves order and financial records while removing customer constraint)
      await tx.order.updateMany({
        where: { customerId },
        data: { customerId: null }
      });

      // 5. Delete customer
      await tx.customer.delete({
        where: { id: customerId }
      });
    });

    res.json({ message: 'Customer deleted successfully' });
  } catch (err) {
    console.error('Error deleting customer:', err);
    res.status(500).json({ message: err.message });
  }
};

const getGlsTriggerStatusIds = async () => {
  try {
    const setting = await prisma.systemSetting.findUnique({ where: { key: 'gls_trigger_status_ids' } });
    if (!setting?.value) return [];
    const parsed = Array.isArray(setting.value)
      ? setting.value
      : (typeof setting.value === 'string' ? JSON.parse(setting.value) : []);
    return Array.isArray(parsed) ? parsed.map((n) => parseInt(n, 10)).filter((n) => !isNaN(n)) : [];
  } catch {
    return [];
  }
};

const setGlsTriggerStatusId = async (statusId, enabled) => {
  const idNum = parseInt(statusId, 10);
  if (isNaN(idNum)) return [];
  const current = await getGlsTriggerStatusIds();
  const next = enabled
    ? Array.from(new Set([...current, idNum]))
    : current.filter((id) => id !== idNum);
  await prisma.systemSetting.upsert({
    where: { key: 'gls_trigger_status_ids' },
    update: { value: JSON.stringify(next) },
    create: { key: 'gls_trigger_status_ids', value: JSON.stringify(next) },
  });
  return next;
};

// Order Statuses
exports.getOrderStatuses = async (req, res) => {
  try {
    const [statuses, glsIds] = await Promise.all([
      prisma.orderStatus.findMany({ 
        orderBy: { sortOrder: 'asc' },
        include: { 
          emailTemplate: true,
          _count: {
            select: { orders: true }
          }
        }
      }),
      getGlsTriggerStatusIds(),
    ]);
    res.set('Cache-Control', 'no-store');
    res.json(statuses.map((s) => ({ ...s, triggersGls: glsIds.includes(s.id) })));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createOrderStatus = async (req, res) => {
  try {
    const { name, sortOrder, isInternal, isVisibleToProduction, triggersProduction, triggersGls, color, customerEmailTemplateId, isInstallmentTrigger, installmentTriggerIndex } = req.body;
    const slug = slugify(name);

    let finalSortOrder = sortOrder;
    if (finalSortOrder === undefined || finalSortOrder === null || finalSortOrder === 0) {
      const maxStatus = await prisma.orderStatus.findFirst({
        orderBy: { sortOrder: 'desc' },
        select: { sortOrder: true }
      });
      finalSortOrder = (maxStatus?.sortOrder || 0) + 1;
    }

    const status = await prisma.orderStatus.create({
      data: { 
        name, 
        slug, 
        sortOrder: finalSortOrder, 
        isInternal: !!isInternal, 
        isVisibleToProduction: isVisibleToProduction !== undefined ? !!isVisibleToProduction : true,
        triggersProduction: !!triggersProduction, 
        color: color || '#6366f1',
        customerEmailTemplateId: customerEmailTemplateId ? parseInt(customerEmailTemplateId) : null,
        isInstallmentTrigger: !!isInstallmentTrigger,
        installmentTriggerIndex: isInstallmentTrigger && installmentTriggerIndex !== undefined && installmentTriggerIndex !== '' ? parseInt(installmentTriggerIndex) : null,
      },
      include: { 
        emailTemplate: true,
        _count: { select: { orders: true } }
      }
    });
    const glsIds = triggersGls !== undefined
      ? await setGlsTriggerStatusId(status.id, !!triggersGls)
      : await getGlsTriggerStatusIds();
    res.status(201).json({ ...status, triggersGls: glsIds.includes(status.id) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateOrderStatus = async (req, res) => {
  try {
    const { name, sortOrder, isInternal, isVisibleToProduction, triggersProduction, triggersGls, isActive, color, customerEmailTemplateId, isInstallmentTrigger, installmentTriggerIndex } = req.body;
    const data = {};
    if (sortOrder !== undefined) data.sortOrder = parseInt(sortOrder);
    if (isInternal !== undefined) data.isInternal = !!isInternal;
    if (isVisibleToProduction !== undefined) data.isVisibleToProduction = !!isVisibleToProduction;
    if (triggersProduction !== undefined) data.triggersProduction = !!triggersProduction;
    if (isActive !== undefined) data.isActive = !!isActive;
    if (color !== undefined) data.color = color;
    if (customerEmailTemplateId !== undefined) data.customerEmailTemplateId = customerEmailTemplateId ? parseInt(customerEmailTemplateId) : null;
    if (isInstallmentTrigger !== undefined) {
      data.isInstallmentTrigger = !!isInstallmentTrigger;
      data.installmentTriggerIndex = data.isInstallmentTrigger && installmentTriggerIndex !== undefined && installmentTriggerIndex !== '' ? parseInt(installmentTriggerIndex) : null;
    }
    if (name) {
      data.name = name;
      data.slug = slugify(name);
    }
    const status = await prisma.orderStatus.update({ 
      where: { id: parseInt(req.params.id) }, 
      data,
      include: { 
        emailTemplate: true,
        _count: { select: { orders: true } }
      }
    });
    const glsIds = triggersGls !== undefined
      ? await setGlsTriggerStatusId(status.id, !!triggersGls)
      : await getGlsTriggerStatusIds();
    res.json({ ...status, triggersGls: glsIds.includes(status.id) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteOrderStatus = async (req, res) => {
  try {
    const statusId = parseInt(req.params.id);
    const { permanent = 'false' } = req.query;

    if (permanent === 'true') {
      const orderCount = await prisma.order.count({
        where: { statusId }
      });
      if (orderCount > 0) {
        return res.status(400).json({
          message: `Cannot permanently delete status because ${orderCount} order(s) are currently assigned to it. You can keep it deactivated instead.`
        });
      }
      await prisma.orderStatus.delete({
        where: { id: statusId }
      });
      return res.json({ message: 'Status permanently deleted' });
    }

    await prisma.orderStatus.update({ 
      where: { id: statusId }, 
      data: { isActive: false } 
    });
    res.json({ message: 'Status deactivated' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Discount Codes
exports.getDiscountCodes = async (req, res) => {
  try {
    const codes = await prisma.discountCode.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        customer: true,
        orders: {
          where: { status: { not: 'CANCELLED' } },
          select: { id: true }
        }
      }
    });
    res.json(codes);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createDiscountCode = async (req, res) => {
  try {
    const { code, type, value, expiresAt, phoneNumber, maxUses } = req.body;
    const discount = await prisma.discountCode.create({
      data: {
        code: code.toUpperCase(),
        type,
        value: parseFloat(value),
        expiresAt: new Date(expiresAt),
        phoneNumber: phoneNumber || null,
        maxUses: maxUses !== undefined && maxUses !== '' && maxUses !== null ? parseInt(maxUses) : null,
        source: 'ADMIN',
      },
    });
    res.status(201).json(discount);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateDiscountCode = async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const { code, type, value, expiresAt, phoneNumber, isActive, maxUses } = req.body;
    const data = {};
    if (code !== undefined) data.code = code.toUpperCase();
    if (type !== undefined) data.type = type;
    if (value !== undefined) data.value = parseFloat(value);
    if (expiresAt !== undefined) data.expiresAt = new Date(expiresAt);
    if (phoneNumber !== undefined) data.phoneNumber = phoneNumber || null;
    if (isActive !== undefined) data.isActive = !!isActive;
    if (maxUses !== undefined) data.maxUses = maxUses !== '' && maxUses !== null ? parseInt(maxUses) : null;

    const updated = await prisma.discountCode.update({
      where: { id },
      data,
    });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteDiscountCode = async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const discount = await prisma.discountCode.findUnique({
      where: { id },
      include: { orders: true }
    });

    if (!discount) {
      return res.status(404).json({ message: 'Discount code not found' });
    }

    if (discount.orders && discount.orders.length > 0) {
      return res.status(400).json({ 
        message: 'This coupon has already been used in completed/placed orders and cannot be deleted.' 
      });
    }

    // Disconnect from any campaign enrollments before deleting
    await prisma.smsCampaignEnrollment.updateMany({
      where: { discountCodeId: id },
      data: { discountCodeId: null }
    });

    await prisma.discountCode.delete({
      where: { id }
    });

    res.json({ message: 'Discount code deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.validateDiscountCode = async (req, res) => {
  try {
    const { code, phone, totalPrice } = req.body;
    const result = await applyDiscountCode(code, phone, parseFloat(totalPrice));
    res.json(result);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

exports.getDiscountSettings = async (req, res) => {
  try {
    const settings = await getDiscountSettings();
    res.json(settings);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateDiscountSettings = async (req, res) => {
  try {
    const { isEnabled, disabledMessage } = req.body;
    const updated = await updateDiscountSettings({ isEnabled, disabledMessage });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Production
exports.getProductionBatches = async (req, res) => {
  try {
    const { startDate, endDate, status, search } = req.query;
    const where = {};
    if (status && status !== 'ALL') {
      where.status = status;
    }
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) where.createdAt.gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }
    if (search) {
      const batchId = parseInt(search);
      if (!isNaN(batchId)) {
        where.id = batchId;
      }
    }
    const batches = await prisma.productionBatch.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { sentByUser: { select: { name: true, email: true } }, _count: { select: { orders: true } } },
    });
    res.json(batches);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteProductionBatch = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: 'Invalid batch ID' });
    }

    const batch = await prisma.productionBatch.findUnique({
      where: { id },
      include: { orders: true }
    });

    if (!batch) {
      return res.status(404).json({ message: 'Batch not found' });
    }

    // 1. Unlink orders so they can be re-batched
    await prisma.order.updateMany({
      where: { productionBatchId: id },
      data: { productionBatchId: null }
    });

    // 2. Delete dispatch logs associated with this batch
    await prisma.productionDispatchLog.deleteMany({
      where: { batchId: id }
    });

    // 3. Delete generated physical files from disk if they exist
    const fs = require('fs');
    const path = require('path');
    if (batch.excelFilePath) {
      const excelFull = path.join(__dirname, '../../public', batch.excelFilePath.replace(/^\//, ''));
      if (fs.existsSync(excelFull)) {
        try { fs.unlinkSync(excelFull); } catch (e) {}
      }
    }
    if (batch.zipFilePath) {
      const zipFull = path.join(__dirname, '../../public', batch.zipFilePath.replace(/^\//, ''));
      if (fs.existsSync(zipFull)) {
        try { fs.unlinkSync(zipFull); } catch (e) {}
      }
    }

    // 4. Delete the batch
    await prisma.productionBatch.delete({
      where: { id }
    });

    res.json({ message: `Batch #${id} deleted successfully` });
  } catch (err) {
    console.error('Error deleting production batch:', err);
    res.status(500).json({ message: err.message || 'Failed to delete batch' });
  }
};

exports.getProductionBatch = async (req, res) => {
  try {
    const batch = await prisma.productionBatch.findUnique({
      where: { id: parseInt(req.params.id) },
      include: { orders: { include: { customer: true } }, logs: { include: { adminUser: { select: { name: true } } } } },
    });
    if (!batch) return res.status(404).json({ message: 'Batch not found' });
    res.json(batch);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.generateProductionBatch = async (req, res) => {
  try {
    const batch = await createProductionBatch();
    if (!batch) return res.json({ message: 'No orders ready for production', batch: null });
    res.status(201).json(batch);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.sendProductionBatch = async (req, res) => {
  try {
    const { recipientEmail, emailSubject, emailBody, targetStatusId, sendExcel, sendZip } = req.body;
    const batch = await sendProductionBatch(parseInt(req.params.id), req.user.id, { recipientEmail, emailSubject, emailBody, targetStatusId, sendExcel, sendZip });
    res.json(batch);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getDispatchLogs = async (req, res) => {
  try {
    const logs = await prisma.productionDispatchLog.findMany({
      orderBy: { sentAt: 'desc' },
      include: { adminUser: { select: { name: true } }, batch: true },
      take: 50,
    });
    res.json(logs);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// SMS Campaigns
const DEFAULT_ALLOWED_DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

const formatAllowedDays = (val) => {
  if (val === undefined || val === null) {
    return JSON.stringify(DEFAULT_ALLOWED_DAYS);
  }
  if (Array.isArray(val)) {
    return JSON.stringify(val);
  }
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) return JSON.stringify(parsed);
    } catch {
      const parts = val.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
      if (parts.length > 0) return JSON.stringify(parts);
    }
    return val;
  }
  return JSON.stringify(DEFAULT_ALLOWED_DAYS);
};

const normalizeCampaign = (c) => {
  if (!c) return c;
  let expiry = 20;
  let type = c.discountType;
  if (type && type.includes(':')) {
    const parts = type.split(':');
    type = parts[0];
    expiry = parseInt(parts[1]) || 20;
  }
  let days = c.allowedDays;
  if (typeof days === 'string') {
    try {
      days = JSON.parse(days);
    } catch {
      days = DEFAULT_ALLOWED_DAYS;
    }
  }
  if (!Array.isArray(days) || days.length === 0) {
    days = DEFAULT_ALLOWED_DAYS;
  }
  return { ...c, discountType: type, discountExpiryDays: expiry, allowedDays: days };
};

exports.getSmsCampaigns = async (req, res) => {
  try {
    const campaigns = await prisma.smsCampaign.findMany({
      include: { steps: { orderBy: { sortOrder: 'asc' } }, _count: { select: { enrollments: true } } },
    });
    res.json(campaigns.map(normalizeCampaign));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createSmsCampaign = async (req, res) => {
  try {
    const { 
      name, 
      steps = [], 
      discountType, 
      discountValue, 
      discountExpiryDays,
      weekdaySendTime,
      weekendSendTime,
      allowedDays,
      sendImmediateOnEnrollment
    } = req.body;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '') + '-' + Math.floor(Math.random() * 1000);

    let finalType = discountType;
    if (discountType && discountExpiryDays) {
      finalType = `${discountType}:${discountExpiryDays}`;
    }

    const campaign = await prisma.smsCampaign.create({
      data: {
        name,
        slug,
        discountType: finalType,
        discountValue: discountValue !== undefined && discountValue !== null && discountValue !== '' ? parseFloat(discountValue) : null,
        weekdaySendTime: weekdaySendTime || '16:00',
        weekendSendTime: weekendSendTime || '12:00',
        allowedDays: formatAllowedDays(allowedDays),
        sendImmediateOnEnrollment: sendImmediateOnEnrollment !== undefined ? !!sendImmediateOnEnrollment : true,
        steps: {
          create: steps.map((s, i) => ({
            dayOffset: parseInt(s.dayOffset) || 0,
            message: s.message,
            sortOrder: s.sortOrder ?? i,
          })),
        },
      },
      include: {
        steps: { orderBy: { sortOrder: 'asc' } },
        _count: { select: { enrollments: true } },
      },
    });
    res.status(201).json(normalizeCampaign(campaign));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getSmsCampaignBySlug = async (req, res) => {
  try {
    const { slug } = req.params;
    const campaign = await prisma.smsCampaign.findUnique({
      where: { slug },
      select: { id: true, name: true, isActive: true },
    });
    if (!campaign || !campaign.isActive) {
      return res.status(404).json({ message: 'Campaign not found' });
    }
    res.json(campaign);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateSmsCampaign = async (req, res) => {
  try {
    const { 
      name, 
      slug, 
      isActive, 
      steps, 
      applyToExisting, 
      discountType, 
      discountValue, 
      discountExpiryDays,
      weekdaySendTime,
      weekendSendTime,
      allowedDays,
      sendImmediateOnEnrollment
    } = req.body;
    const id = parseInt(req.params.id);

    const hasBasicUpdates = (
      name !== undefined || 
      isActive !== undefined || 
      slug !== undefined || 
      discountType !== undefined || 
      discountValue !== undefined || 
      discountExpiryDays !== undefined ||
      weekdaySendTime !== undefined ||
      weekendSendTime !== undefined ||
      allowedDays !== undefined ||
      sendImmediateOnEnrollment !== undefined
    );

    if (hasBasicUpdates) {
      let finalType = discountType;
      if (discountType && discountExpiryDays) {
        finalType = `${discountType}:${discountExpiryDays}`;
      } else if (discountType) {
        finalType = `${discountType}:20`; // default fallback if updating just type
      }

      await prisma.smsCampaign.update({
        where: { id },
        data: { 
          ...(name !== undefined && { name }), 
          ...(isActive !== undefined && { isActive }),
          ...(slug !== undefined && { slug }),
          ...(discountType !== undefined && { discountType: finalType }),
          ...(discountValue !== undefined && { discountValue: discountValue !== null && discountValue !== '' ? parseFloat(discountValue) : null }),
          ...(weekdaySendTime !== undefined && { weekdaySendTime }),
          ...(weekendSendTime !== undefined && { weekendSendTime }),
          ...(allowedDays !== undefined && { allowedDays: formatAllowedDays(allowedDays) }),
          ...(sendImmediateOnEnrollment !== undefined && { sendImmediateOnEnrollment: !!sendImmediateOnEnrollment }),
        }
      });
    }

    if (steps) {
      await prisma.smsCampaignStep.deleteMany({ where: { campaignId: id } });
      await prisma.smsCampaignStep.createMany({
        data: steps.map((s, i) => ({
          campaignId: id,
          dayOffset: parseInt(s.dayOffset) || 0,
          message: s.message,
          sortOrder: s.sortOrder ?? i,
          isActive: s.isActive !== false,
        })),
      });
    }

    if (applyToExisting) {
      const { calculateStepSchedule, normalizeRecipientPhone } = require('../services/sms.service');
      // Fetch updated campaign with steps
      const updatedCampaign = await prisma.smsCampaign.findUnique({
        where: { id },
        include: { steps: { where: { isActive: true }, orderBy: { sortOrder: 'asc' } } }
      });

      // Auto-link any unlinked orders first
      const unlinkedOrders = await prisma.order.findMany({
        where: { customerId: null },
        select: { id: true, customerEmail: true, customerDetails: true }
      });
      if (unlinkedOrders.length > 0) {
        const customers = await prisma.customer.findMany({
          select: { id: true, email: true, phone: true }
        });
        for (const ord of unlinkedOrders) {
          let matchedCust = null;
          if (ord.customerEmail) {
            matchedCust = customers.find(c => c.email && c.email.toLowerCase() === ord.customerEmail.toLowerCase());
          }
          if (!matchedCust && ord.customerDetails) {
            try {
              const cd = typeof ord.customerDetails === 'string' ? JSON.parse(ord.customerDetails) : ord.customerDetails;
              const p = (cd.phone || '').replace(/\D/g, '');
              if (p.length >= 8) {
                matchedCust = customers.find(c => (c.phone || '').replace(/\D/g, '').endsWith(p.slice(-8)));
              }
            } catch (e) {}
          }
          if (matchedCust) {
            await prisma.order.update({
              where: { id: ord.id },
              data: { customerId: matchedCust.id }
            }).catch(() => {});
          }
        }
      }

      // Fetch all enrollments for this campaign
      const enrollments = await prisma.smsCampaignEnrollment.findMany({
        where: { campaignId: id },
        include: { 
          customer: { 
            include: { 
              orders: { 
                where: { status: { not: 'CANCELLED' } } 
              } 
            } 
          }, 
          discountCode: true 
        }
      });

      const enrollmentIds = enrollments.map(e => e.id);
      if (enrollmentIds.length > 0) {
        // Delete all currently pending or scheduled messages for these enrollments
        await prisma.smsMessage.deleteMany({
          where: {
            enrollmentId: { in: enrollmentIds },
            status: { in: ['PENDING', 'SCHEDULED'] }
          }
        });

        // Parse actual discount type and expiry days
        let actualType = null;
        let expiryDays = 20;
        if (updatedCampaign && updatedCampaign.discountType) {
          if (updatedCampaign.discountType.includes(':')) {
            const parts = updatedCampaign.discountType.split(':');
            actualType = parts[0];
            expiryDays = parseInt(parts[1]) || 20;
          } else {
            actualType = updatedCampaign.discountType;
          }
        }

        // Re-generate future messages based on new schedule and steps
        const newMessages = [];
        for (const enrollment of enrollments) {
          const customer = enrollment.customer;
          if (!customer || customer.smsOptOut || !customer.smsMarketingConsent) {
            continue;
          }
          // Do not send automated marketing if customer already has active order
          if (customer.orders && customer.orders.length > 0) {
            continue;
          }

          if (enrollment.discountCode && !enrollment.discountCode.usedAt) {
            const discountUpdateData = {};
            if (actualType !== undefined) {
              discountUpdateData.type = actualType;
            }
            if (updatedCampaign.discountValue !== undefined) {
              discountUpdateData.value = updatedCampaign.discountValue !== null ? parseFloat(updatedCampaign.discountValue) : null;
            }
            if (expiryDays !== undefined) {
              const expiresAt = new Date(enrollment.enrolledAt);
              expiresAt.setDate(expiresAt.getDate() + expiryDays);
              discountUpdateData.expiresAt = expiresAt;
            }

            if (Object.keys(discountUpdateData).length > 0) {
              enrollment.discountCode = await prisma.discountCode.update({
                where: { id: enrollment.discountCode.id },
                data: discountUpdateData
              });
            }
          }

          const recipientPhone = normalizeRecipientPhone(customer.phone);
          if (!recipientPhone) continue;

          for (const step of updatedCampaign.steps) {
            const scheduledFor = calculateStepSchedule(enrollment.enrolledAt, parseInt(step.dayOffset) || 0, updatedCampaign);

            // Only queue messages that are in the future
            if (scheduledFor > new Date()) {
              const discountCode = enrollment.discountCode;
              const frontendBaseUrl = process.env.FRONTEND_BASE_URL || 'https://studenterhue.studentlife.dk/studentlife';
              const campaignSlug = updatedCampaign.slug || '';

              const vars = {
                name: customer.name,
                discountCode: discountCode?.code || '',
                expiryDate: discountCode ? new Date(discountCode.expiresAt).toLocaleDateString('da-DK', { timeZone: 'Europe/Copenhagen' }) : '',
                link: campaignSlug ? `${frontendBaseUrl}/sms-signup/${campaignSlug}` : ''
              };

              const parsedMessage = step.message
                .replace(/\{\{name\}\}/g, vars.name)
                .replace(/\{\{discountCode\}\}/g, vars.discountCode)
                .replace(/\{\{expiryDate\}\}/g, vars.expiryDate)
                .replace(/\{\{link\}\}/g, vars.link);

              newMessages.push({
                customerId: enrollment.customerId,
                enrollmentId: enrollment.id,
                phone: recipientPhone,
                message: parsedMessage,
                scheduledFor,
                status: 'SCHEDULED'
              });
            }
          }
        }

        if (newMessages.length > 0) {
          await prisma.smsMessage.createMany({ data: newMessages });
        }
      }
    }

    const campaign = await prisma.smsCampaign.findUnique({
      where: { id },
      include: { steps: { orderBy: { sortOrder: 'asc' } }, _count: { select: { enrollments: true } } },
    });
    res.json(normalizeCampaign(campaign));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteSmsCampaign = async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const force = req.query.force === 'true';
    
    // Check if campaign has enrollments
    const enrollmentsCount = await prisma.smsCampaignEnrollment.count({ where: { campaignId: id } });
    if (enrollmentsCount > 0) {
      if (!force) {
        return res.status(400).json({ message: 'Cannot delete campaign that has enrollments. Deactivate it instead.' });
      }

      // Cascade delete:
      // 1. Fetch enrollments to get discount codes and enrollment IDs
      const enrollments = await prisma.smsCampaignEnrollment.findMany({
        where: { campaignId: id },
        select: { id: true, discountCodeId: true }
      });
      
      const enrollmentIds = enrollments.map(e => e.id);
      const discountCodeIds = enrollments.map(e => e.discountCodeId).filter(Boolean);
      
      // Delete associated SMS Messages
      if (enrollmentIds.length > 0) {
        await prisma.smsMessage.deleteMany({
          where: { enrollmentId: { in: enrollmentIds } }
        });
      }
      
      // Delete associated Enrollments
      await prisma.smsCampaignEnrollment.deleteMany({
        where: { campaignId: id }
      });
      
      // Delete associated DiscountCodes
      if (discountCodeIds.length > 0) {
        await prisma.discountCode.deleteMany({
          where: { id: { in: discountCodeIds } }
        });
      }
    }

    await prisma.smsCampaign.delete({ where: { id } });
    res.json({ message: 'Campaign deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.exportCampaignNonPurchasers = async (req, res) => {
  const campaignId = parseInt(req.params.id);
  try {
    const enrollments = await prisma.smsCampaignEnrollment.findMany({
      where: {
        campaignId,
        customer: { orders: { none: {} } }
      },
      include: { customer: true, discountCode: true }
    });
    
    let csv = "Name,Phone,Email,DiscountCode\n";
    enrollments.forEach(e => {
      csv += `"${e.customer.name}","${e.customer.phone}","${e.customer.email}","${e.discountCode?.code || ''}"\n`;
    });
    
    res.header('Content-Type', 'text/csv');
    res.attachment(`campaign_${campaignId}_non_purchasers.csv`);
    return res.send(csv);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getSmsMessages = async (req, res) => {
  try {
    const { campaignId, status, dateFrom, dateTo, search, orderStatus } = req.query;

    // Auto-link any unlinked orders to customer by email or phone so customer.orders is fully populated
    const unlinkedOrders = await prisma.order.findMany({
      where: { customerId: null },
      select: { id: true, customerEmail: true, customerDetails: true }
    });
    if (unlinkedOrders.length > 0) {
      const customers = await prisma.customer.findMany({
        select: { id: true, email: true, phone: true }
      });
      for (const ord of unlinkedOrders) {
        let matchedCust = null;
        if (ord.customerEmail) {
          matchedCust = customers.find(c => c.email && c.email.toLowerCase() === ord.customerEmail.toLowerCase());
        }
        if (!matchedCust && ord.customerDetails) {
          try {
            const cd = typeof ord.customerDetails === 'string' ? JSON.parse(ord.customerDetails) : ord.customerDetails;
            const p = (cd.phone || '').replace(/\D/g, '');
            if (p.length >= 8) {
              matchedCust = customers.find(c => (c.phone || '').replace(/\D/g, '').endsWith(p.slice(-8)));
            }
          } catch (e) {}
        }
        if (matchedCust) {
          await prisma.order.update({
            where: { id: ord.id },
            data: { customerId: matchedCust.id }
          }).catch(() => {});
        }
      }
    }

    // Auto-cleanup: Cancel any pending/scheduled messages for customers who already placed active orders
    await prisma.smsMessage.updateMany({
      where: {
        status: { in: ['SCHEDULED', 'PENDING'] },
        customer: {
          orders: {
            some: { status: { not: 'CANCELLED' } }
          }
        }
      },
      data: { status: 'CANCELLED' }
    });

    const where = {};
    if (campaignId) {
      where.enrollment = { campaignId: parseInt(campaignId) };
    }
    if (status) {
      where.status = status;
    }
    if (dateFrom || dateTo) {
      where.scheduledFor = {};
      if (dateFrom) where.scheduledFor.gte = new Date(dateFrom);
      if (dateTo) where.scheduledFor.lte = new Date(dateTo);
    }
    if (search) {
      where.OR = [
        { phone: { contains: search } },
        { customer: { name: { contains: search } } },
        { customer: { email: { contains: search } } }
      ];
    }
    
    if (orderStatus) {
      if (orderStatus === 'NOT_CANCELLED' || orderStatus === 'ACTIVE') {
        where.customer = {
          ...where.customer,
          orders: { some: { status: { not: 'CANCELLED' } } }
        };
      } else if (orderStatus === 'CANCELLED') {
        where.customer = {
          ...where.customer,
          orders: {
            some: { status: 'CANCELLED' },
            none: { status: { not: 'CANCELLED' } }
          }
        };
      } else if (orderStatus === 'NO_ORDER') {
        where.customer = {
          ...where.customer,
          orders: { none: {} }
        };
      }
    }

    const messages = await prisma.smsMessage.findMany({
      where,
      orderBy: { id: 'desc' },
      include: { 
        customer: { 
          select: { 
            id: true, 
            name: true, 
            phone: true, 
            email: true, 
            school: true, 
            orders: { select: { id: true, status: true, orderNumber: true } } 
          } 
        },
        enrollment: {
          select: { 
            campaignId: true, 
            campaign: { select: { id: true, name: true, slug: true } } 
          }
        }
      },
    });
    res.json(messages);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteSmsMessage = async (req, res) => {
  const id = parseInt(req.params.id);
  try {
    const msg = await prisma.smsMessage.findUnique({
      where: { id }
    });

    if (!msg) {
      return res.status(404).json({ message: 'Message not found' });
    }

    // Delete ONLY the targeted SMS message (Customer & DiscountCode are NEVER deleted)
    await prisma.smsMessage.delete({ where: { id } });

    res.json({ message: 'Message deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteRecipientMessages = async (req, res) => {
  try {
    const { messageIds, phone, customerId } = req.body;

    let targetIds = [];
    if (Array.isArray(messageIds) && messageIds.length > 0) {
      targetIds = messageIds.map(id => parseInt(id)).filter(id => !isNaN(id));
    } else if (phone) {
      const clean = phone.replace(/\D/g, '');
      const localPhone = clean.length >= 8 ? clean.slice(-8) : clean;
      const msgs = await prisma.smsMessage.findMany({
        where: {
          OR: [
            { phone: phone },
            { phone: clean },
            { phone: localPhone },
            { phone: `45${localPhone}` },
            { phone: `+45${localPhone}` }
          ]
        },
        select: { id: true }
      });
      targetIds = msgs.map(m => m.id);
    } else if (customerId) {
      const msgs = await prisma.smsMessage.findMany({
        where: { customerId: parseInt(customerId) },
        select: { id: true }
      });
      targetIds = msgs.map(m => m.id);
    }

    if (targetIds.length === 0) {
      return res.status(404).json({ message: 'No messages found to delete' });
    }

    // Delete ONLY the target SMS messages (Customer, Orders, & DiscountCodes are NEVER touched)
    await prisma.smsMessage.deleteMany({
      where: { id: { in: targetIds } }
    });

    res.json({ message: `${targetIds.length} message(s) deleted successfully` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Excel Config
exports.getExcelColumns = async (req, res) => {
  try {
    const columns = await prisma.excelColumnConfig.findMany({ orderBy: { sortOrder: 'asc' } });
    res.json(columns);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateExcelColumns = async (req, res) => {
  try {
    const { columns } = req.body;
    for (const col of columns) {
      const data = { headerLabel: col.headerLabel, sortOrder: col.sortOrder, isVisible: col.isVisible };
      if (col.fieldKey !== undefined) data.fieldKey = col.fieldKey;
      await prisma.excelColumnConfig.update({
        where: { id: col.id },
        data,
      });
    }
    const updated = await prisma.excelColumnConfig.findMany({ orderBy: { sortOrder: 'asc' } });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateExcelColumn = async (req, res) => {
  try {
    const { fieldKey, headerLabel, sortOrder, isVisible } = req.body;
    const data = {};
    if (fieldKey !== undefined) data.fieldKey = fieldKey;
    if (headerLabel !== undefined) data.headerLabel = headerLabel;
    if (sortOrder !== undefined) data.sortOrder = sortOrder;
    if (isVisible !== undefined) data.isVisible = isVisible;
    const column = await prisma.excelColumnConfig.update({
      where: { id: parseInt(req.params.id) },
      data,
    });
    res.json(column);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createExcelColumn = async (req, res) => {
  try {
    const { fieldKey, headerLabel, sortOrder } = req.body;
    const column = await prisma.excelColumnConfig.create({
      data: { fieldKey, headerLabel, sortOrder: sortOrder ?? 0, isVisible: true },
    });
    res.status(201).json(column);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteExcelColumn = async (req, res) => {
  try {
    await prisma.excelColumnConfig.delete({
      where: { id: parseInt(req.params.id) },
    });
    res.json({ message: 'Excel column deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Email Templates
exports.getEmailTemplates = async (req, res) => {
  try {
    const templates = await prisma.emailTemplate.findMany({
      include: {
        statuses: {
          select: {
            id: true,
            name: true,
            color: true,
            isActive: true,
          },
        },
      },
      orderBy: { id: 'asc' },
    });
    res.json(templates);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateEmailTemplate = async (req, res) => {
  try {
    const { subject, body, name } = req.body;
    const template = await prisma.emailTemplate.update({
      where: { key: req.params.key },
      data: { subject, body, name },
    });
    res.json(template);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createEmailTemplate = async (req, res) => {
  try {
    const { key, name, subject, body } = req.body;
    const template = await prisma.emailTemplate.create({
      data: { 
        key: key || slugify(name || 'Custom Template'), 
        name: name || 'Custom Template',
        subject, 
        body 
      },
    });
    res.status(201).json(template);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteEmailTemplate = async (req, res) => {
  try {
    const templateId = parseInt(req.params.id);
    if (isNaN(templateId)) {
      return res.status(400).json({ message: 'Invalid template ID' });
    }

    const template = await prisma.emailTemplate.findUnique({
      where: { id: templateId },
      include: {
        statuses: {
          select: {
            id: true,
            name: true,
            color: true,
            isActive: true,
          },
        },
      },
    });

    if (!template) {
      return res.status(404).json({ message: 'Email template not found' });
    }

    if (template.statuses && template.statuses.length > 0) {
      const statusNames = template.statuses.map(s => `"${s.name}"`).join(', ');
      return res.status(400).json({
        message: `This email template is currently attached to Order Status(es): ${statusNames}. Please remove or change the template in Order Statuses first before deleting.`,
        attachedStatuses: template.statuses,
      });
    }

    await prisma.emailTemplate.delete({
      where: { id: templateId },
    });
    res.json({ message: 'Template deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Settings
exports.getSettings = async (req, res) => {
  try {
    const settings = await prisma.systemSetting.findMany();
    res.json(settings);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateSetting = async (req, res) => {
  try {
    const { key, value } = req.body;
    const serialized = typeof value === 'string' ? value : JSON.stringify(value);
    const setting = await prisma.systemSetting.upsert({
      where: { key },
      update: { value: serialized },
      create: { key, value: serialized },
    });
    // setting.value is auto-parsed by prisma.js extension; return as-is
    res.json(setting);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Public marketing
exports.smsSignup = async (req, res) => {
  try {
    const { registerSmsSignup } = require('../services/sms.service');
    const result = await registerSmsSignup(req.body);
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

exports.smsWebhook = async (req, res) => {
  try {
    const { handleSmsOptOut } = require('../services/sms.service');
    console.log(`\n[SMS WEBHOOK] Received payload:`, JSON.stringify(req.body, null, 2));
    
    // Check if it's a Delivery Report (DLR)
    let webhookId = req.body.msg_id || req.body.id;
    let status = req.body.status;

    if (req.body.event_type === 'message.status.sms' && req.body.event) {
      webhookId = req.body.event.msg_id;
      status = req.body.event.status;
    }

    if (status && webhookId) {
      const gatewayId = String(webhookId);
      console.log(`[SMS WEBHOOK] Delivery report received: ID=${gatewayId}, Status=${status}`);
      
      const message = await prisma.smsMessage.findUnique({
        where: { gatewayId }
      });
      
      if (message) {
        await prisma.smsMessage.update({
          where: { gatewayId },
          data: { status }
        });
        console.log(`[SMS WEBHOOK] Updated message ${message.id} to ${status}`);
      }
      return res.json({ received: true });
    }

    // Otherwise, assume it might be an inbound MO SMS (e.g. STOP)
    const body = req.body.Body || req.body.message || '';
    const from = req.body.From || req.body.phone || '';

    if (body.trim().toUpperCase() === 'STOP') {
      await handleSmsOptOut(from.replace(/\D/g, '').slice(-10));
      return res.json({ message: 'Opt-out processed' });
    }
    res.json({ received: true });
  } catch (err) {
    console.error('[SMS WEBHOOK] Error:', err.message);
    res.status(500).json({ message: err.message });
  }
};

exports.forceSendSmsMessage = async (req, res) => {
  try {
    const messageId = parseInt(req.params.id);
    const msg = await prisma.smsMessage.findUnique({
      where: { id: messageId },
      include: { customer: true }
    });
    if (!msg) return res.status(404).json({ message: 'Message not found' });

    // When admin manually clicks "Force Send", ensure consent is active for this send
    if (msg.customer && (msg.customer.smsOptOut || !msg.customer.smsMarketingConsent)) {
      await prisma.customer.update({
        where: { id: msg.customer.id },
        data: { smsMarketingConsent: true, smsOptOut: false }
      }).catch(() => {});
    }

    const { sendSms, normalizeRecipientPhone } = require('../services/sms.service');
    // Prefer the SMS campaign message phone
    const rawTargetPhone = msg.phone || msg.customer?.phone;
    const normalizedPhone = normalizeRecipientPhone(rawTargetPhone);

    const result = await sendSms(normalizedPhone, msg.message);
    if (result.sent) {
      await prisma.smsMessage.update({
        where: { id: messageId },
        data: {
          phone: normalizedPhone,
          status: 'SENT',
          sentAt: new Date(),
          gatewayId: result.gatewayId
        }
      });
      res.json({ success: true, message: 'Message sent successfully' });
    } else {
      await prisma.smsMessage.update({
        where: { id: messageId },
        data: {
          phone: normalizedPhone,
          status: 'FAILED'
        }
      });
      res.status(500).json({ success: false, message: result.error || 'Failed to send SMS' });
    }
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateRecipientPhone = async (req, res) => {
  try {
    const { customerId, phone: currentPhone, newPhone } = req.body;
    if (!newPhone) {
      return res.status(400).json({ message: 'New phone number is required' });
    }

    const { normalizeRecipientPhone } = require('../services/sms.service');
    const normalizedNewPhone = normalizeRecipientPhone(newPhone);
    const cleanDigits = normalizedNewPhone.replace(/\D/g, '');

    if (!cleanDigits || cleanDigits.length < 8) {
      return res.status(400).json({ message: 'Invalid phone number (minimum 8 digits required)' });
    }

    let targetCustomerId = customerId ? parseInt(customerId) : null;

    if (!targetCustomerId && currentPhone) {
      const existingCustomer = await prisma.customer.findFirst({
        where: {
          OR: [
            { phone: currentPhone },
            { phone: normalizeRecipientPhone(currentPhone) },
            { phone: currentPhone.replace(/\D/g, '') },
          ]
        }
      });
      if (existingCustomer) {
        targetCustomerId = existingCustomer.id;
      }
    }

    // ONLY update SMS campaign messages for this recipient (do NOT touch customer profile or discount codes)
    const updateConditions = [];
    if (targetCustomerId) {
      updateConditions.push({ customerId: targetCustomerId });
    }
    if (currentPhone) {
      updateConditions.push({ phone: currentPhone });
      updateConditions.push({ phone: normalizeRecipientPhone(currentPhone) });
      updateConditions.push({ phone: currentPhone.replace(/\D/g, '') });
    }

    if (updateConditions.length > 0) {
      await prisma.smsMessage.updateMany({
        where: { OR: updateConditions },
        data: {
          phone: normalizedNewPhone
        }
      });
    }

    res.json({
      success: true,
      message: `SMS campaign phone number updated to +${normalizedNewPhone}`,
      normalizedPhone: normalizedNewPhone
    });
  } catch (err) {
    console.error('Failed to update recipient phone:', err);
    res.status(500).json({ message: err.message });
  }
};

exports.updateSmsMessage = async (req, res) => {
  try {
    const messageId = parseInt(req.params.id);
    const { message, phone, scheduledFor } = req.body;

    if (!messageId) {
      return res.status(400).json({ message: 'Invalid message ID' });
    }

    const updateData = {};
    if (message !== undefined) {
      if (!message.trim()) {
        return res.status(400).json({ message: 'Message text cannot be empty' });
      }
      updateData.message = message.trim();
    }
    if (phone !== undefined) {
      const { normalizeRecipientPhone } = require('../services/sms.service');
      updateData.phone = normalizeRecipientPhone(phone);
    }
    if (scheduledFor !== undefined) {
      updateData.scheduledFor = new Date(scheduledFor);
    }

    const updated = await prisma.smsMessage.update({
      where: { id: messageId },
      data: updateData
    });

    res.json({
      success: true,
      message: 'Message updated successfully',
      data: updated
    });
  } catch (err) {
    console.error('Failed to update SMS message:', err);
    res.status(500).json({ message: err.message });
  }
};
