const prisma = require('../utils/prisma');
const { generateDiscountCode } = require('../utils/helpers');

const normalizeRecipientPhone = (phone, defaultCountryCode = '45') => {
  if (!phone) return '';
  let clean = String(phone).replace(/\D/g, '');
  if (clean.startsWith('00')) {
    clean = clean.slice(2);
  }
  // Standard Danish mobile numbers are 8 digits
  if (clean.length === 8) {
    clean = `${defaultCountryCode}${clean}`;
  }
  return clean;
};

const DAY_MAP = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

// Helper to get date components in Europe/Copenhagen timezone
const getCopenhagenParts = (date = new Date()) => {
  const dtf = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Copenhagen',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    weekday: 'short',
    hour12: false
  });
  const parts = {};
  for (const { type, value } of dtf.formatToParts(date)) {
    parts[type] = value;
  }
  return {
    year: parseInt(parts.year, 10),
    month: parseInt(parts.month, 10),
    day: parseInt(parts.day, 10),
    hour: parseInt(parts.hour === '24' ? '0' : parts.hour, 10),
    minute: parseInt(parts.minute, 10),
    weekday: (parts.weekday || '').toUpperCase() // 'MON', 'TUE', etc.
  };
};

// Helper to create a UTC Date corresponding to a specific year, month, day, hour, minute in Europe/Copenhagen
const makeCopenhagenDate = (year, month, day, hour = 0, minute = 0) => {
  const pad = (n) => String(n).padStart(2, '0');
  const dStr = `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00Z`;
  const tempUtc = new Date(dStr);
  
  const dtf = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Copenhagen',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hour12: false
  });
  const parts = Object.fromEntries(dtf.formatToParts(tempUtc).map(p => [p.type, p.value]));
  const cphHour = parseInt(parts.hour === '24' ? '0' : parts.hour, 10);
  
  const targetUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0);
  const renderedCphUtcMs = Date.UTC(
    parseInt(parts.year, 10),
    parseInt(parts.month, 10) - 1,
    parseInt(parts.day, 10),
    cphHour,
    parseInt(parts.minute, 10),
    0
  );
  const diffMs = renderedCphUtcMs - targetUtcMs;
  return new Date(targetUtcMs - diffMs);
};

const calculateStepSchedule = (enrolledAt, dayOffset, campaign = {}) => {
  const enrollmentDate = new Date(enrolledAt || new Date());
  const offset = parseInt(dayOffset, 10) || 0;
  
  // If Day 0 and immediate sending is enabled, send immediately
  const sendImmediate = campaign.sendImmediateOnEnrollment !== false;
  if (offset === 0 && sendImmediate) {
    return new Date(enrollmentDate);
  }

  // Allowed days parsing
  let allowed = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
  if (campaign.allowedDays) {
    try {
      const parsed = typeof campaign.allowedDays === 'string' 
        ? JSON.parse(campaign.allowedDays) 
        : campaign.allowedDays;
      if (Array.isArray(parsed) && parsed.length > 0) {
        allowed = parsed.map(d => String(d).toUpperCase());
      }
    } catch (e) {
      // fallback to all days
    }
  }

  // Get enrollment date in Copenhagen timezone
  const cphEnrollment = getCopenhagenParts(enrollmentDate);
  
  // Start checking from (enrollment date + offset)
  let checkUtc = new Date(Date.UTC(cphEnrollment.year, cphEnrollment.month - 1, cphEnrollment.day + offset, 12, 0, 0));
  
  let safetyLoop = 0;
  while (safetyLoop < 14) {
    const parts = getCopenhagenParts(checkUtc);
    const isAllowed = allowed.includes(parts.weekday);
    
    const isWeekend = (parts.weekday === 'SAT' || parts.weekday === 'SUN');
    const timeStr = isWeekend 
      ? (campaign.weekendSendTime || '12:00')
      : (campaign.weekdaySendTime || '16:00');
    
    const [hours, minutes] = timeStr.split(':').map(n => parseInt(n, 10) || 0);
    const candidateDate = makeCopenhagenDate(parts.year, parts.month, parts.day, hours, minutes);
    
    if (isAllowed) {
      // For Day 0 when immediate send is false, if today's send time has already passed, move to next allowed day
      if (offset === 0 && candidateDate <= enrollmentDate) {
        checkUtc.setUTCDate(checkUtc.getUTCDate() + 1);
        safetyLoop++;
        continue;
      }
      return candidateDate;
    }
    
    checkUtc.setUTCDate(checkUtc.getUTCDate() + 1);
    safetyLoop++;
  }

  return new Date(enrollmentDate.getTime() + offset * 86400000);
};

const scheduleCampaignMessages = async (enrollmentId, customer, discountCode) => {
  const enrollment = await prisma.smsCampaignEnrollment.findUnique({
    where: { id: enrollmentId },
    include: { campaign: { include: { steps: { where: { isActive: true }, orderBy: { sortOrder: 'asc' } } } } },
  });

  if (!enrollment) return;

  const frontendBaseUrl = process.env.FRONTEND_BASE_URL || 'https://studenterhue.studentlife.dk/studentlife';
  const campaignSlug = enrollment.campaign.slug || '';

  const vars = {
    name: customer.name,
    discountCode: discountCode?.code || '',
    expiryDate: discountCode ? new Date(discountCode.expiresAt).toLocaleDateString('da-DK', { timeZone: 'Europe/Copenhagen' }) : '',
    link: campaignSlug ? `${frontendBaseUrl}/sms-signup/${campaignSlug}` : '',
  };

  const recipientPhone = normalizeRecipientPhone(customer.phone);

  for (const step of enrollment.campaign.steps) {
    const message = step.message
      .replace(/\{\{name\}\}/g, vars.name)
      .replace(/\{\{discountCode\}\}/g, vars.discountCode)
      .replace(/\{\{expiryDate\}\}/g, vars.expiryDate)
      .replace(/\{\{link\}\}/g, vars.link);

    const scheduledFor = calculateStepSchedule(enrollment.enrolledAt, step.dayOffset, enrollment.campaign);

    await prisma.smsMessage.create({
      data: {
        customerId: customer.id,
        enrollmentId,
        phone: recipientPhone,
        message,
        scheduledFor,
        status: scheduledFor <= new Date() ? 'PENDING' : 'SCHEDULED',
      },
    });
  }
};

const sendSms = async (phone, message) => {
  const normalizedPhone = normalizeRecipientPhone(phone);
  console.log(`\n[SMS] Attempting to send to ${normalizedPhone} (raw: ${phone})...`);
  
  if (!normalizedPhone) {
    console.error('[SMS] Send failed: Invalid or empty phone number');
    return { sent: false, error: 'Invalid or empty phone number' };
  }

  if (process.env.GATEWAYAPI_TOKEN) {
    try {
      const fetch = (await import('node-fetch')).default;
      const recipientNumber = parseInt(normalizedPhone, 10);
      
      const payload = {
        sender: process.env.GATEWAYAPI_SENDER || 'StudentLife',
        message: message,
        recipient: recipientNumber
      };
      
      console.log(`[SMS] Payload to GatewayAPI:`, payload);

      const response = await fetch('https://messaging.gatewayapi.com/mobile/single', {
        method: 'POST',
        headers: {
          'Authorization': 'Token ' + process.env.GATEWAYAPI_TOKEN,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      
      const data = await response.json();
      console.log(`[SMS] GatewayAPI Response HTTP ${response.status}:`, data);
      
      if (!response.ok) {
        throw new Error(data.message || data.detail || 'GatewayAPI error');
      }
      return { 
        sent: true, 
        provider: 'gatewayapi', 
        gatewayId: data.ids ? String(data.ids[0]) : (data.msg_id ? String(data.msg_id) : null) 
      };
    } catch (err) {
      console.error('[SMS] GatewayAPI SMS error:', err.message);
      return { sent: false, error: err.message };
    }
  }

  console.log(`[SMS STUB] To: ${normalizedPhone} | Message: ${message}`);
  return { sent: true, provider: 'stub', gatewayId: 'stub_' + Date.now() };
};

const processPendingSms = async () => {
  const now = new Date();

  // Auto-restore future messages for opted-in customers who have NO active orders
  // (Fixes premature cancellations caused by abandoned checkout attempts)
  try {
    await prisma.smsMessage.updateMany({
      where: {
        status: 'CANCELLED',
        scheduledFor: { gte: now },
        customer: {
          smsOptOut: false,
          smsMarketingConsent: true,
          orders: { none: { status: { not: 'CANCELLED' } } }
        }
      },
      data: { status: 'SCHEDULED' }
    });
  } catch (err) {
    console.error('[SMS] Error auto-restoring prematurely cancelled messages:', err.message);
  }

  console.log(`\n[SMS] processPendingSms triggered at ${now.toISOString()}`);
  const pending = await prisma.smsMessage.findMany({
    where: {
      status: { in: ['SCHEDULED', 'PENDING'] },
      scheduledFor: { lte: now },
      OR: [
        { enrollmentId: null },
        { enrollment: { campaign: { isActive: true } } }
      ]
    },
    include: {
      customer: true,
      enrollment: {
        include: { campaign: true }
      }
    },
    take: 50,
  });

  console.log(`[SMS] Found ${pending.length} pending messages to send.`);

  for (const msg of pending) {
    // If the campaign associated with this enrollment is paused/inactive, do not send
    if (msg.enrollment && msg.enrollment.campaign && !msg.enrollment.campaign.isActive) {
      console.log(`[SMS] Skipping msg ID ${msg.id}: Campaign "${msg.enrollment.campaign.name}" is paused.`);
      continue;
    }

    if (!msg.customer.smsMarketingConsent || msg.customer.smsOptOut) {
      console.log(`[SMS] Skipping msg ID ${msg.id} due to opt-out or missing consent`);
      await prisma.smsMessage.update({
        where: { id: msg.id },
        data: { status: 'CANCELLED' },
      });
      continue;
    }

    const result = await sendSms(msg.phone, msg.message);
    console.log(`[SMS] DB Update for msg ID ${msg.id}: status=${result.sent ? 'SENT' : 'FAILED'} gatewayId=${result.gatewayId || 'N/A'}`);
    await prisma.smsMessage.update({
      where: { id: msg.id },
      data: {
        status: result.sent ? 'SENT' : 'FAILED',
        sentAt: result.sent ? new Date() : null,
        gatewayId: result.gatewayId || null,
      },
    });
  }
};

const cancelPendingCampaignMessages = async (customerId) => {
  await prisma.smsMessage.updateMany({
    where: { customerId: customerId, status: { in: ['SCHEDULED', 'PENDING'] } },
    data: { status: 'CANCELLED' },
  });
};

const handleSmsOptOut = async (phone) => {
  const normalized = normalizeRecipientPhone(phone);
  const clean = (phone || '').replace(/\D/g, '');
  const local = clean.length >= 8 ? clean.slice(-8) : clean;

  const customer = await prisma.customer.findFirst({
    where: {
      OR: [
        { phone: normalized },
        { phone: clean },
        { phone: local },
        { phone: `+${normalized}` },
        { phone: `45${local}` }
      ]
    }
  });
  if (!customer) return false;

  await prisma.customer.update({
    where: { id: customer.id },
    data: { smsOptOut: true, smsOptOutAt: new Date(), smsMarketingConsent: false },
  });

  await prisma.smsMessage.updateMany({
    where: { customerId: customer.id, status: { in: ['SCHEDULED', 'PENDING'] } },
    data: { status: 'CANCELLED' },
  });

  return true;
};

const registerSmsSignup = async ({ name, phone, email, school, gdprConsent, campaignId, localPhone: providedLocalPhone }) => {
  const cleanDigits = String(phone || '').replace(/\D/g, '');
  const normalizedPhone = normalizeRecipientPhone(phone);
  const localPhone = providedLocalPhone 
    ? String(providedLocalPhone).replace(/\D/g, '') 
    : (cleanDigits.length > 8 ? cleanDigits.slice(-8) : cleanDigits);

  console.log(`\n[SMS] registerSmsSignup called for: ${name} (normalized: ${normalizedPhone}, local: ${localPhone}) - Campaign: ${campaignId}`);
  if (!gdprConsent) {
    console.error('[SMS] GDPR consent missing');
    throw new Error('GDPR consent is required');
  }

  let campaign = null;
  if (campaignId) {
    campaign = await prisma.smsCampaign.findUnique({ where: { id: parseInt(campaignId) } });
  }
  if (!campaign) {
    campaign = await prisma.smsCampaign.findFirst({ where: { isActive: true } });
  }

  // Find if customer already exists by phone (check normalized, raw, and local) or email
  let customer = await prisma.customer.findFirst({
    where: {
      OR: [
        { phone: normalizedPhone },
        { phone: cleanDigits },
        { phone: localPhone },
        { phone: `+${normalizedPhone}` },
        { phone: `45${localPhone}` }
      ]
    }
  });
  if (!customer && email) {
    customer = await prisma.customer.findUnique({ where: { email } });
  }

  // Check duplicate enrollment for this campaign
  if (customer && campaign) {
    const existingEnrollment = await prisma.smsCampaignEnrollment.findFirst({
      where: {
        campaignId: campaign.id,
        customerId: customer.id,
      },
    });
    if (existingEnrollment) {
      throw new Error('Du er allerede tilmeldt denne kampagne');
    }
  }

  if (customer) {
    customer = await prisma.customer.update({
      where: { id: customer.id },
      data: {
        name,
        phone: normalizedPhone, // Always store standardized phone with country code
        school: school || customer.school,
        smsMarketingConsent: true,
        smsConsentAt: new Date(),
        gdprConsentAt: new Date(),
        smsOptOut: false,
        smsOptOutAt: null,
      },
    });
  } else {
    customer = await prisma.customer.create({
      data: {
        name,
        email,
        phone: normalizedPhone,
        school,
        smsMarketingConsent: true,
        smsConsentAt: new Date(),
        gdprConsentAt: new Date(),
      },
    });
  }

  let discountCode = null;
  if (campaign && campaign.discountValue && campaign.discountValue > 0 && campaign.discountType) {
    let expiryDays = 20; // default to 20 days
    let actualType = campaign.discountType;
    
    if (actualType.includes(':')) {
      const parts = actualType.split(':');
      actualType = parts[0];
      expiryDays = parseInt(parts[1]) || 20;
    }

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + expiryDays);

    discountCode = await prisma.discountCode.create({
      data: {
        code: localPhone,
        type: actualType,
        value: campaign.discountValue,
        expiresAt,
        phoneNumber: normalizedPhone,
        customerId: customer.id,
        maxUses: 1,
        source: 'QR',
      },
    });
  }

  if (campaign) {
    const enrollment = await prisma.smsCampaignEnrollment.create({
      data: {
        campaignId: campaign.id,
        customerId: customer.id,
        discountCodeId: discountCode ? discountCode.id : null,
      },
    });
    await scheduleCampaignMessages(enrollment.id, customer, discountCode);
    
    // Process immediate (Day 0) messages instantly without waiting for the 15m cron job
    processPendingSms().catch(err => console.error("Failed to send instant SMS:", err.message));
  }

  return { customer, discountCode, alreadyRegistered: false };
};

module.exports = {
  normalizeRecipientPhone,
  calculateStepSchedule,
  scheduleCampaignMessages,
  sendSms,
  processPendingSms,
  cancelPendingCampaignMessages,
  handleSmsOptOut,
  registerSmsSignup,
};

