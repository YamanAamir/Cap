const prisma = require('../utils/prisma');
const { Prisma } = require('@prisma/client');
const { sendCustomerStatusEmail } = require('../services/core.service');
const {
  GLS_LABELS_DIR,
  resolveGlsCountry,
  createShipmentForOrder,
  searchParcelShops,
  buildGlsShippingNotificationEmail,
} = require('../services/gls.service');

// Auto-fix orders whose installmentDetails were corrupted into 100+ rates by character-count string bug
const fixCorruptedInstallments = async (order) => {
  if (!order || !order.installmentDetails) return order;

  let details = order.installmentDetails;
  if (typeof details === 'string') {
    try { details = JSON.parse(details); } catch { return order; }
  }

  if (details && Array.isArray(details.installments) && details.installments.length > 20) {
    let plan = order.installmentPlan;
    if (!plan && order.installmentPlanId) {
      plan = await prisma.installmentPlan.findUnique({ where: { id: order.installmentPlanId } });
    }

    let planRows = plan ? plan.installments : [];
    if (typeof planRows === 'string') {
      try { planRows = JSON.parse(planRows); } catch { planRows = []; }
    }
    if (!Array.isArray(planRows) || planRows.length === 0) {
      planRows = [{ label: 'Rate 2' }, { label: 'Rate 3' }];
    }

    const downPayment = plan?.downPaymentAmount || details.downPayment || 399;
    const remainingAmount = Math.max(0, (order.totalPrice || 0) - downPayment);
    const installmentCount = planRows.length;
    const installmentAmount = installmentCount > 0 ? (remainingAmount / installmentCount).toFixed(2) : 0;

    const firstPaidAt = details.installments[0]?.paidAt || order.orderDate || new Date().toISOString();

    const correctedInstallments = [
      {
        amount: downPayment,
        label: "1. betaling (ved bestilling)",
        status: 'Paid',
        paidAt: firstPaidAt
      }
    ];

    for (let i = 0; i < installmentCount; i++) {
      const prevInst = details.installments[i + 1];
      correctedInstallments.push({
        amount: parseFloat(installmentAmount),
        label: planRows[i]?.label || `${i + 2}. rate`,
        status: (prevInst && prevInst.status === 'Paid') ? 'Paid' : 'Pending',
        paidAt: (prevInst && prevInst.status === 'Paid') ? prevInst.paidAt : null
      });
    }

    const fixedDetails = {
      downPayment,
      installments: correctedInstallments
    };

    try {
      await prisma.order.update({
        where: { id: order.id },
        data: { installmentDetails: JSON.stringify(fixedDetails) }
      });
    } catch (e) {
      console.error('Failed to update fixed installment details:', e);
    }

    order.installmentDetails = fixedDetails;
  }

  return order;
};

const getOrders = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 50,
      search = '',
      sortBy = 'createdAt',
      order = 'desc',
      status = 'all',
      statusId = 'all',
      installment = 'all',
      isVisibleToProduction = null,
      dateFilter = 'all',
      startDate,
      endDate,
    } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const take = parseInt(limit);

    const where = {};
    const andConditions = [];

    if (search) {
      andConditions.push({
        OR: [
          { customerEmail: { contains: search } },
          { orderNumber: { contains: search } },
        ]
      });
    }

    if (status !== 'all') {
      where.status = status;
    }

    if (statusId !== 'all') {
      where.statusId = parseInt(statusId);
    }

    if (isVisibleToProduction === 'true') {
      andConditions.push({
        OR: [
          { orderStatus: { isVisibleToProduction: true } },
          { orderStatus: { triggersProduction: true } },
          { productionBatchId: { not: null } },
          { productionBatch: { status: 'SENT' } }
        ]
      });
    }

    if (installment === 'yes') {
      andConditions.push({
        OR: [
          { installmentPlanId: { not: null } },
          {
            AND: [
              { installmentDetails: { not: null } },
              { installmentDetails: { not: "" } },
              { installmentDetails: { not: "null" } }
            ]
          }
        ]
      });
    } else if (installment === 'no') {
      where.installmentPlanId = null;
      andConditions.push({
        OR: [
          { installmentDetails: null },
          { installmentDetails: "" },
          { installmentDetails: "null" }
        ]
      });
    }

    const activeDateFilter = dateFilter !== 'all' ? dateFilter : (req.query.filter || 'all');
    let dateStart = null;
    let dateEnd = null;

    if (activeDateFilter === 'today') {
      const now = new Date();
      // Cutoff for local midnight (UTC+3 to UTC+5 offset): 19:00 UTC yesterday to 23:59:59 UTC today
      dateStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1, 19, 0, 0, 0));
      dateEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
    } else if (activeDateFilter === 'month' || activeDateFilter === 'this_month') {
      const now = new Date();
      dateStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      dateStart.setHours(dateStart.getHours() - 12);
      dateEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
      dateEnd.setHours(dateEnd.getHours() + 12);
    } else if (activeDateFilter === 'custom' || startDate || endDate) {
      if (startDate) {
        if (typeof startDate === 'string' && startDate.includes('-')) {
          const parts = startDate.split('T')[0].split('-').map(Number);
          if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
            dateStart = new Date(parts[0], parts[1] - 1, parts[2] - 1, 18, 0, 0, 0);
          }
        }
        if (!dateStart) {
          dateStart = new Date(startDate);
          dateStart.setHours(dateStart.getHours() - 12);
        }
      }
      if (endDate) {
        if (typeof endDate === 'string' && endDate.includes('-')) {
          const parts = endDate.split('T')[0].split('-').map(Number);
          if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
            dateEnd = new Date(parts[0], parts[1] - 1, parts[2] + 1, 6, 0, 0, 0);
          }
        }
        if (!dateEnd) {
          dateEnd = new Date(endDate);
          dateEnd.setHours(dateEnd.getHours() + 12);
        }
      }
    }

    if (dateStart || dateEnd) {
      const dateObj = {};
      if (dateStart) dateObj.gte = dateStart;
      if (dateEnd) dateObj.lte = dateEnd;
      where.createdAt = dateObj;
    }

    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    const orderBy = {};
    orderBy[sortBy] = order;

    const baseWhere = { ...where };
    delete baseWhere.status;
    delete baseWhere.statusId;

    const [rawOrders, totalCount, statusCountsRaw, totalAllOrders] = await prisma.$transaction([
      prisma.order.findMany({
        where,
        skip,
        take,
        orderBy,
        include: {
          orderStatus: true,
          customer: true,
          discountCode: true,
          installmentPlan: true,
        },
      }),
      prisma.order.count({ where }),
      prisma.order.groupBy({
        by: ['statusId'],
        where: baseWhere,
        _count: { id: true },
      }),
      prisma.order.count({ where: baseWhere }),
    ]);

    const orders = await Promise.all(rawOrders.map(fixCorruptedInstallments));

    const statusCounts = {};
    statusCountsRaw.forEach(sc => {
      if (sc.statusId !== null && sc.statusId !== undefined) {
        statusCounts[sc.statusId] = sc._count.id;
      }
    });

    res.status(200).json({
      orders,
      statusCounts,
      totalAllOrders,
      pagination: {
        totalCount,
        totalPages: Math.ceil(totalCount / take),
        currentPage: parseInt(page),
        limit: take,
      },
    });
  } catch (error) {
    console.error('Error fetching orders:', error);
    res.status(500).json({ message: 'Error fetching orders' });
  }
};

const getOrderById = async (req, res) => {
  try {
    const { id } = req.params;
    let order = await prisma.order.findUnique({
      where: { id: parseInt(id) },
      include: {
        orderStatus: true,
        customer: true,
        discountCode: true,
        productionBatch: true,
        installmentPlan: true,
      },

    });

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    order = await fixCorruptedInstallments(order);

    res.status(200).json(order);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching order' });
  }
};

const processSingleOrderStatusUpdate = async (id, statusOrId, reqUser, reqHeaders = {}) => {
  const orderId = parseInt(id);
  if (isNaN(orderId)) {
    throw new Error('Invalid order ID');
  }

  const existingOrder = await prisma.order.findUnique({
    where: { id: orderId },
    include: { orderStatus: true },
  });

  if (!existingOrder) {
    throw new Error(`Order ${id} not found`);
  }

  const data = {};
  let newOrderStatus = null;

  if (statusOrId !== undefined && statusOrId !== null && statusOrId !== '') {
    const numericStatusId = parseInt(statusOrId);
    if (!isNaN(numericStatusId)) {
      const orderStatus = await prisma.orderStatus.findUnique({ where: { id: numericStatusId } });
      if (orderStatus) {
        data.statusId = orderStatus.id;
        data.status = orderStatus.name.toUpperCase().replace(/\s+/g, '_');
        newOrderStatus = orderStatus;
      } else {
        throw new Error(`Order status with ID ${statusOrId} not found`);
      }
    } else {
      data.status = String(statusOrId);
      const orderStatus = await prisma.orderStatus.findFirst({
        where: { name: { equals: String(statusOrId).replace(/_/g, ' ') } },
      });
      if (orderStatus) {
        data.statusId = orderStatus.id;
        newOrderStatus = orderStatus;
      }
    }
  }

  // Append to audit history
  if (newOrderStatus) {
    let custDetails = existingOrder.customerDetails;
    if (typeof custDetails === 'string') {
      try { custDetails = JSON.parse(custDetails); } catch { custDetails = {}; }
    } else if (!custDetails || typeof custDetails !== 'object') {
      custDetails = {};
    } else {
      custDetails = { ...custDetails };
    }
    if (!Array.isArray(custDetails._history)) {
      custDetails._history = custDetails._history ? [custDetails._history] : [];
    } else {
      custDetails._history = [...custDetails._history];
    }

    const prevStatusName = existingOrder.orderStatus?.name || existingOrder.status || 'Pending';
    const prevStatusColor = existingOrder.orderStatus?.color || '#6366f1';

    custDetails._history.unshift({
      id: `hist_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      timestamp: new Date().toISOString(),
      type: 'STATUS_CHANGE',
      badge: `${prevStatusName} ➔ ${newOrderStatus.name}`,
      title: `Status opdateret til "${newOrderStatus.name}"`,
      description: `Status blev ændret fra "${prevStatusName}" til "${newOrderStatus.name}". ${newOrderStatus.customerEmailTemplateId ? 'Kunde-email blev automatisk afsendt.' : ''}`,
      oldStatus: prevStatusName,
      newStatus: newOrderStatus.name,
      oldStatusColor: prevStatusColor,
      newStatusColor: newOrderStatus.color,
      performedBy: reqUser?.name || reqUser?.email || 'Admin',
    });

    data.customerDetails = typeof custDetails === 'string' ? custDetails : JSON.stringify(custDetails);
  }

  const updatedOrder = await prisma.order.update({
    where: { id: orderId },
    data,
    include: {
      orderStatus: true,
      customer: true,
      discountCode: true,
      installmentPlan: true,
    },
  });

  // Auto-create GLS Denmark shipment & Danish notification when status is configured for GLS trigger
  const statusNameLower = String(newOrderStatus?.name || '').trim().toLowerCase();
  const statusSlugLower = String(newOrderStatus?.slug || '').trim().toLowerCase();
  let glsTriggerIds = [];
  try {
    const glsSetting = await prisma.systemSetting.findUnique({ where: { key: 'gls_trigger_status_ids' } });
    if (glsSetting?.value) {
      const parsed = Array.isArray(glsSetting.value)
        ? glsSetting.value
        : (typeof glsSetting.value === 'string' ? JSON.parse(glsSetting.value) : []);
      if (Array.isArray(parsed)) glsTriggerIds = parsed.map((n) => parseInt(n, 10));
    }
  } catch {}
  const isSendToCustomer =
    (newOrderStatus && glsTriggerIds.includes(newOrderStatus.id)) ||
    statusNameLower === 'send to customer' ||
    statusNameLower === 'sent to customer' ||
    statusNameLower === 'afsendt til kunden' ||
    statusNameLower === 'sendt til kunden' ||
    statusSlugLower === 'send-to-customer' ||
    statusSlugLower === 'send_to_customer' ||
    statusSlugLower === 'afsendt-til-kunden';

  if (newOrderStatus && isSendToCustomer) {
    let glsCustDetails = updatedOrder.customerDetails;
    if (typeof glsCustDetails === 'string') {
      try { glsCustDetails = JSON.parse(glsCustDetails); } catch { glsCustDetails = {}; }
    } else if (!glsCustDetails || typeof glsCustDetails !== 'object') {
      glsCustDetails = {};
    } else {
      glsCustDetails = { ...glsCustDetails };
    }
    if (!Array.isArray(glsCustDetails._history)) {
      glsCustDetails._history = glsCustDetails._history ? [glsCustDetails._history] : [];
    } else {
      glsCustDetails._history = [...glsCustDetails._history];
    }

    if (!glsCustDetails._gls?.trackingNumber && resolveGlsCountry(glsCustDetails.country || 'Denmark')) {
      try {
        const glsData = await createShipmentForOrder(updatedOrder, glsCustDetails);
        glsCustDetails._gls = glsData;
        glsCustDetails._history.unshift({
          id: `hist_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          timestamp: new Date().toISOString(),
          type: 'GLS_SHIPMENT',
          badge: 'GLS Label Created',
          title: `GLS forsendelse oprettet (${glsData.trackingNumber})`,
          description: `Trackingnummer: ${glsData.trackingNumber} | Service: ${glsData.serviceType} | Format: ${glsData.labelFormat}`,
          performedBy: reqUser?.name || reqUser?.email || 'System',
        });

        await prisma.order.update({
          where: { id: updatedOrder.id },
          data: { customerDetails: JSON.stringify(glsCustDetails) },
        });
        updatedOrder.customerDetails = JSON.stringify(glsCustDetails);

        // Send Danish shipping notification email automatically if no custom template is already attached
        if (!newOrderStatus.customerEmailTemplateId && updatedOrder.customerEmail) {
          const { sendOrderEmail } = require('../services/core.service');
          const { subject, html } = buildGlsShippingNotificationEmail({
            order: updatedOrder,
            customerDetails: glsCustDetails,
            glsData,
          });
          sendOrderEmail(updatedOrder.customerEmail, subject, html, updatedOrder.orderNumber).catch((err) => {
            console.error('Failed to send Danish GLS shipping email:', err);
          });
        }
      } catch (glsErr) {
        console.error(`GLS auto-shipment failed for order ${updatedOrder.orderNumber}:`, glsErr.message);
        glsCustDetails._glsError = {
          message: glsErr.message,
          timestamp: new Date().toISOString(),
        };
        glsCustDetails._history.unshift({
          id: `hist_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          timestamp: new Date().toISOString(),
          type: 'GLS_ERROR',
          badge: 'GLS Fejl',
          title: 'GLS label kunne ikke oprettes automatisk',
          description: glsErr.message,
          performedBy: reqUser?.name || reqUser?.email || 'System',
        });
        await prisma.order.update({
          where: { id: updatedOrder.id },
          data: { customerDetails: JSON.stringify(glsCustDetails) },
        });
        updatedOrder.customerDetails = JSON.stringify(glsCustDetails);
      }
    }
  }

  if (newOrderStatus && newOrderStatus.customerEmailTemplateId) {
    // Send email asynchronously without blocking the response
    sendCustomerStatusEmail(updatedOrder.id, newOrderStatus.customerEmailTemplateId).catch(err => {
      console.error('Failed to send customer status email in background:', err);
    });
  }

  if (newOrderStatus && newOrderStatus.isInstallmentTrigger && newOrderStatus.installmentTriggerIndex !== null && newOrderStatus.installmentTriggerIndex !== undefined) {
    const idx = newOrderStatus.installmentTriggerIndex;
    let instDetails = updatedOrder.installmentDetails;
    if (typeof instDetails === 'string') {
      try { instDetails = JSON.parse(instDetails); } catch { instDetails = null; }
    }
    if (instDetails && instDetails.installments && instDetails.installments[idx]) {
      const installment = instDetails.installments[idx];
      if (installment.status !== 'Paid') {
        const protocol = reqHeaders['x-forwarded-proto'] || 'http';
        const host = reqHeaders['x-forwarded-host'] || (reqHeaders.get ? reqHeaders.get('host') : 'localhost');
        const rawUrl = process.env.API_BASE_URL || process.env.VITE_API_BASE_URL || `${protocol}://${host}`;
        
        const apiRoot = rawUrl.endsWith('/api') ? rawUrl : `${rawUrl.replace(/\/$/, '')}/api`;
        const frontendParam = (instDetails && instDetails.frontendUrl) ? `&frontendUrl=${encodeURIComponent(instDetails.frontendUrl)}` : '';
        const paymentLink = `${apiRoot}/sendEmail/pay-installment?orderId=${updatedOrder.id}&installmentIndex=${idx}${frontendParam}`;
        
        let custDetailsObj = updatedOrder.customerDetails;
        if (typeof custDetailsObj === 'string') {
          try { custDetailsObj = JSON.parse(custDetailsObj); } catch { custDetailsObj = {}; }
        }
        let emailData = null;
        try {
          const { buildInstallmentPaymentRequestEmail } = require('./sendEmail.controller');
          emailData = buildInstallmentPaymentRequestEmail({
            order: updatedOrder,
            installment,
            installmentIndex: idx,
            paymentLink
          });
        } catch (genErr) {
          console.error('Error generating branded installment email:', genErr);
        }

        const subject = emailData ? emailData.subject : `Din næste rate for ordre ${updatedOrder.orderNumber} er klar til betaling`;
        const body = emailData ? emailData.html : `
          <h2>Hej ${custDetailsObj?.firstName || ''},</h2>
          <p>Din næste rate (<strong>${installment.label}</strong>) på <strong>${installment.amount} DKK</strong> er nu klar til at blive betalt.</p>
          <p>Klik på linket nedenfor for at fuldføre betalingen sikkert:</p>
          <p><a href="${paymentLink}" style="display:inline-block; padding:10px 20px; background-color:#16a34a; color:#fff; text-decoration:none; border-radius:5px; font-weight:bold;">Betal nu</a></p>
          <p>Tak fordi du handler hos os!</p>
        `;
        
        try {
          const { sendOrderEmail } = require('../services/core.service');
          sendOrderEmail(updatedOrder.customerEmail, subject, body).catch(err => {
            console.error('Failed to send installment payment email:', err);
          });
        } catch (mailErr) {
          console.error('Failed to load email service:', mailErr);
        }
      }
    }
  }

  return await fixCorruptedInstallments(updatedOrder);
};

const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, statusId } = req.body;
    const result = await processSingleOrderStatusUpdate(id, statusId || status, req.user, req.headers);
    res.status(200).json(result);
  } catch (error) {
    console.error('Error updating order status:', error);
    res.status(500).json({ message: 'Error updating order status', error: error.message });
  }
};

const bulkUpdateOrderStatus = async (req, res) => {
  try {
    const { orderIds, statusId } = req.body;
    if (!Array.isArray(orderIds) || orderIds.length === 0) {
      return res.status(400).json({ message: 'No orders provided' });
    }
    if (!statusId) {
      return res.status(400).json({ message: 'Status ID is required' });
    }

    const updatedOrders = [];
    const errors = [];

    for (const orderId of orderIds) {
      try {
        const orderResult = await processSingleOrderStatusUpdate(orderId, statusId, req.user, req.headers);
        updatedOrders.push(orderResult);
      } catch (err) {
        errors.push({ orderId, error: err.message });
      }
    }

    res.status(200).json({
      message: `Successfully updated ${updatedOrders.length} order(s)`,
      updatedCount: updatedOrders.length,
      orders: updatedOrders,
      errors,
    });
  } catch (error) {
    console.error('Error in bulkUpdateOrderStatus:', error);
    res.status(500).json({ message: 'Error updating bulk order status', error: error.message });
  }
};

const bulkDeleteOrders = async (req, res) => {
  try {
    const { orderIds } = req.body;
    if (!Array.isArray(orderIds) || orderIds.length === 0) {
      return res.status(400).json({ message: 'No orders provided' });
    }

    const numericIds = orderIds.map(id => parseInt(id)).filter(id => !isNaN(id));

    const result = await prisma.order.deleteMany({
      where: { id: { in: numericIds } },
    });

    res.status(200).json({
      message: `${result.count} order(s) deleted successfully`,
      deletedCount: result.count,
    });
  } catch (error) {
    console.error('Error in bulkDeleteOrders:', error);
    res.status(500).json({ message: 'Error deleting bulk orders', error: error.message });
  }
};

const deleteOrder = async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.order.delete({
      where: { id: parseInt(id) }
    });
    res.status(200).json({ message: 'Order deleted successfully' });
  } catch (error) {
    console.error('Error deleting order:', error);
    res.status(500).json({ message: 'Error deleting order' });
  }
};

const updateOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const { orderNumber, customerEmail, customerDetails, selectedOptions, totalPrice, statusId, packageName, program } = req.body;

    const existingOrder = await prisma.order.findUnique({ where: { id: parseInt(id) } });
    if (!existingOrder) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const data = {};
    if (orderNumber !== undefined && String(orderNumber).trim() !== '') data.orderNumber = String(orderNumber).trim();
    if (customerEmail !== undefined) data.customerEmail = customerEmail;
    if (totalPrice !== undefined && !isNaN(parseFloat(totalPrice))) data.totalPrice = parseFloat(totalPrice);
    if (packageName !== undefined) data.packageName = packageName;
    if (program !== undefined) data.program = program;
    if (selectedOptions !== undefined) {
      data.selectedOptions = typeof selectedOptions === 'string' ? selectedOptions : JSON.stringify(selectedOptions);
    }

    let custDetailsObj = customerDetails !== undefined ? customerDetails : existingOrder.customerDetails;
    if (typeof custDetailsObj === 'string') {
      try { custDetailsObj = JSON.parse(custDetailsObj); } catch { custDetailsObj = {}; }
    } else if (!custDetailsObj || typeof custDetailsObj !== 'object') {
      custDetailsObj = {};
    } else {
      custDetailsObj = { ...custDetailsObj };
    }

    if (!Array.isArray(custDetailsObj._history)) {
      custDetailsObj._history = custDetailsObj._history ? [custDetailsObj._history] : [];
    } else {
      custDetailsObj._history = [...custDetailsObj._history];
    }
    custDetailsObj._history.unshift({
      id: `hist_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      timestamp: new Date().toISOString(),
      type: 'ORDER_EDITED',
      badge: 'Order Edited',
      title: 'Ordredetaljer opdateret af admin',
      description: 'Kunde- og/eller huedetaljer blev redigeret i dashboardet.',
      performedBy: req.user?.name || req.user?.email || 'Admin',
    });
    data.customerDetails = JSON.stringify(custDetailsObj);

    let newOrderStatus = null;
    if (statusId) {
      const orderStatus = await prisma.orderStatus.findUnique({
        where: { id: parseInt(statusId) }
      });
      if (orderStatus) {
        data.statusId = orderStatus.id;
        data.status = orderStatus.name.toUpperCase().replace(/\s+/g, '_');
        newOrderStatus = orderStatus;
      }
    }

    const updatedOrder = await prisma.order.update({
      where: { id: parseInt(id) },
      data,
      include: {
        orderStatus: true,
        customer: true,
      }
    });

    if (newOrderStatus && newOrderStatus.customerEmailTemplateId) {
      sendCustomerStatusEmail(updatedOrder.id, newOrderStatus.customerEmailTemplateId).catch(err => {
        console.error('Failed to send customer status email in background:', err);
      });
    }

    if (newOrderStatus && newOrderStatus.isInstallmentTrigger && newOrderStatus.installmentTriggerIndex !== null) {
      const idx = newOrderStatus.installmentTriggerIndex;
      if (updatedOrder.installmentDetails && updatedOrder.installmentDetails.installments && updatedOrder.installmentDetails.installments[idx]) {
        const installment = updatedOrder.installmentDetails.installments[idx];
        if (installment.status !== 'Paid') {
          const protocol = req.headers['x-forwarded-proto'] || req.protocol;
          const host = req.headers['x-forwarded-host'] || req.get('host');
          const rawUrl = process.env.API_BASE_URL || process.env.VITE_API_BASE_URL || `${protocol}://${host}`;
          
          const apiRoot = rawUrl.endsWith('/api') ? rawUrl : `${rawUrl.replace(/\/$/, '')}/api`;
          let existingInstDetails = updatedOrder.installmentDetails;
          if (typeof existingInstDetails === 'string') {
            try { existingInstDetails = JSON.parse(existingInstDetails); } catch { existingInstDetails = null; }
          }
          const frontendParam = (existingInstDetails && existingInstDetails.frontendUrl) ? `&frontendUrl=${encodeURIComponent(existingInstDetails.frontendUrl)}` : '';
          const paymentLink = `${apiRoot}/sendEmail/pay-installment?orderId=${updatedOrder.id}&installmentIndex=${idx}${frontendParam}`;
          
          let emailData = null;
          try {
            const { buildInstallmentPaymentRequestEmail } = require('./sendEmail.controller');
            emailData = buildInstallmentPaymentRequestEmail({
              order: updatedOrder,
              installment,
              installmentIndex: idx,
              paymentLink
            });
          } catch (genErr) {
            console.error('Error generating branded installment email:', genErr);
          }

          const subject = emailData ? emailData.subject : `Din næste rate for ordre ${updatedOrder.orderNumber} er klar til betaling`;
          const body = emailData ? emailData.html : `
            <h2>Hej ${updatedOrder.customerDetails?.firstName || ''},</h2>
            <p>Din næste rate (<strong>${installment.label}</strong>) på <strong>${installment.amount} DKK</strong> er nu klar til at blive betalt.</p>
            <p>Klik på linket nedenfor for at fuldføre betalingen sikkert:</p>
            <p><a href="${paymentLink}" style="display:inline-block; padding:10px 20px; background-color:#16a34a; color:#fff; text-decoration:none; border-radius:5px; font-weight:bold;">Betal nu</a></p>
            <p>Tak fordi du handler hos os!</p>
          `;
          
          const { sendOrderEmail } = require('../services/core.service');
          sendOrderEmail(updatedOrder.customerEmail, subject, body).catch(err => {
            console.error('Failed to send installment payment email:', err);
          });
        }
      }
    }

    res.status(200).json(updatedOrder);
  } catch (error) {
    console.error('Error updating order:', error);
    res.status(500).json({ message: 'Error updating order' });
  }
};

const resendOrderEmails = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      sendToCustomer = true,
      sendToAdmin = true,
      sendToFactory = true,
      customCustomerEmail,
      customAdminEmail,
      customFactoryEmail,
    } = req.body;

    const order = await prisma.order.findUnique({
      where: { id: parseInt(id) },
      include: { orderStatus: true, customer: true }
    });

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const {
      createEmailTransporter,
      capOrderEmail,
      capOrderAdminEmail,
      factoryOrderEmail
    } = require('./sendEmail.controller');

    const safeParse = (data) => {
      if (!data) return {};
      if (typeof data === 'object') return data;
      try { return JSON.parse(data); } catch { return {}; }
    };

    const customerDetails = safeParse(order.customerDetails);
    const selectedOptions = safeParse(order.selectedOptions);
    const capImages = safeParse(order.capImages);

    // Prepare attachments for customer email if capImages exist
    let capAttachments = [];
    if (capImages && typeof capImages === 'object') {
      Object.entries(capImages).forEach(([key, val]) => {
        if (typeof val === 'string' && val.startsWith('data:image')) {
          const parts = val.split(';base64,');
          if (parts[1]) {
            capAttachments.push({
              filename: `cap-${key}.png`,
              content: Buffer.from(parts[1], 'base64'),
              cid: `cap_${key}_image`
            });
          }
        }
      });
    }

    const orderPayload = {
      customerDetails,
      selectedOptions,
      totalPrice: order.totalPrice,
      currency: order.currency || 'DKK',
      orderNumber: order.orderNumber,
      orderDate: order.orderDate ? new Date(order.orderDate) : new Date(),
      packageName: order.packageName,
      program: order.program,
      email: customCustomerEmail || order.customerEmail,
    };

    const transporter = createEmailTransporter();
    const sentResults = [];
    const errors = [];

    // 1. Send to Customer
    if (sendToCustomer) {
      const targetEmail = customCustomerEmail || order.customerEmail;
      if (targetEmail) {
        try {
          const emailContent = capOrderEmail(orderPayload);
          await transporter.sendMail({
            from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
            to: targetEmail,
            subject: emailContent.subject,
            html: emailContent.html,
            text: emailContent.text,
            attachments: capAttachments,
            __logMeta: { orderNumber: order.orderNumber },
          });
          sentResults.push(`Kunde (${targetEmail})`);
        } catch (err) {
          console.error('Failed to send customer email:', err);
          errors.push(`Kunde: ${err.message}`);
        }
      }
    }

    // 2. Send to Admin
    if (sendToAdmin) {
      const targetAdminEmail = customAdminEmail || 'salg@studentlife.dk';
      try {
        const emailContentAdmin = capOrderAdminEmail(orderPayload);
        await transporter.sendMail({
          from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
          to: targetAdminEmail,
          subject: emailContentAdmin.subject,
          html: emailContentAdmin.html,
          text: emailContentAdmin.text,
          __logMeta: { orderNumber: order.orderNumber },
        });
        sentResults.push(`Admin (${targetAdminEmail})`);
      } catch (err) {
        console.error('Failed to send admin email:', err);
        errors.push(`Admin: ${err.message}`);
      }
    }

    // 3. Send to Factory
    if (sendToFactory) {
      try {
        const manufacturerSetting = await prisma.systemSetting.findUnique({ where: { key: 'manufacturer_email' } });
        const targetFactoryEmail = 'salg@studentlife.dk';
        const emailContentFactory = await factoryOrderEmail(orderPayload);
        await transporter.sendMail({
          from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
          to: targetFactoryEmail,
          subject: emailContentFactory.subject,
          html: emailContentFactory.html,
          text: emailContentFactory.text,
          __logMeta: { orderNumber: order.orderNumber },
        });
        sentResults.push(`Fabrik (${targetFactoryEmail})`);
      } catch (err) {
        console.error('Failed to send factory email:', err);
        errors.push(`Fabrik: ${err.message}`);
      }
    }

    if (sentResults.length === 0 && errors.length > 0) {
      return res.status(500).json({ message: 'Kunne ikke afsende valgte emails', errors });
    }

    // Log to order history
    if (sentResults.length > 0) {
      let custDetails = customerDetails;
      if (!Array.isArray(custDetails._history)) custDetails._history = [];
      custDetails._history.unshift({
        id: `hist_email_${Date.now()}`,
        timestamp: new Date().toISOString(),
        type: 'EMAIL_SENT',
        badge: 'Email Sendt',
        badgeColor: '#10b981',
        title: `Ordre-emails afsendt`,
        description: `Manuel afsendelse af ordredokumenter til: ${sentResults.join(', ')}`,
        performedBy: req.user?.name || req.user?.email || 'Admin',
      });

      await prisma.order.update({
        where: { id: order.id },
        data: { customerDetails: typeof custDetails === 'string' ? custDetails : JSON.stringify(custDetails) }
      });
    }

    return res.status(200).json({
      message: `Emails succesfuldt sendt til: ${sentResults.join(', ')}`,
      sentTo: sentResults,
      errors: errors.length > 0 ? errors : undefined,
    });

  } catch (error) {
    console.error('Error in resendOrderEmails:', error);
    res.status(500).json({ message: 'Error sending order emails', error: error.message });
  }
};

const resendInstallmentEmail = async (req, res) => {
  try {
    const { id } = req.params;
    const { installmentIndex, recipientEmail } = req.body;

    if (installmentIndex === undefined || installmentIndex === null) {
      return res.status(400).json({ success: false, message: 'installmentIndex er påkrævet' });
    }

    const idx = parseInt(installmentIndex, 10);
    if (isNaN(idx) || idx < 0) {
      return res.status(400).json({ success: false, message: 'Ugyldigt installmentIndex' });
    }

    const order = await prisma.order.findUnique({
      where: { id: parseInt(id, 10) },
      include: { orderStatus: true, customer: true, installmentPlan: true }
    });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Ordre ikke fundet' });
    }

    let details = order.installmentDetails;
    if (typeof details === 'string') {
      try { details = JSON.parse(details); } catch (e) { details = {}; }
    }

    if (!details || !Array.isArray(details.installments) || !details.installments[idx]) {
      return res.status(404).json({ 
        success: false, 
        message: `Rate på indeks ${idx} blev ikke fundet på denne ordre.` 
      });
    }

    const targetInstallment = details.installments[idx];

    // Must be paid to resend payment success email
    const isPaid = String(targetInstallment.status || '').toLowerCase() === 'paid' || idx === 0;
    if (!isPaid) {
      return res.status(400).json({ 
        success: false, 
        message: 'Kan ikke gensende betalingskvittering for en rate, der endnu ikke er betalt.' 
      });
    }

    // Determine target email
    const targetEmail = (recipientEmail || order.customerEmail || order.customer?.email || '').trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      return res.status(400).json({ 
        success: false, 
        message: 'Indtast venligst en gyldig modtager e-mailadresse.' 
      });
    }

    const { sendInstallmentConfirmationEmail } = require('./sendEmail.controller');

    await sendInstallmentConfirmationEmail({
      order,
      installment: targetInstallment,
      installmentIndex: idx,
      details,
      overrideRecipientEmail: targetEmail
    });

    return res.status(200).json({
      success: true,
      message: `Kvittering for ${targetInstallment.label || `Rate ${idx + 1}`} er succesfuldt sendt til ${targetEmail}`,
      recipient: targetEmail,
      installmentLabel: targetInstallment.label || `Rate ${idx + 1}`,
      amount: targetInstallment.amount
    });
  } catch (error) {
    console.error('Error in resendInstallmentEmail:', error);
    return res.status(500).json({ 
      success: false, 
      message: error.message || 'Fejl under afsendelse af ratekvittering' 
    });
  }
};

/**
 * Manually mark an installment as Paid in the database (without sending email)
 */
exports.markInstallmentPaid = async (req, res) => {
  try {
    const { id } = req.params;
    const { installmentIndex, paidAt, status = 'Paid' } = req.body;

    const order = await prisma.order.findUnique({
      where: { id: parseInt(id) }
    });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Ordre ikke fundet' });
    }

    let details = order.installmentDetails;
    if (typeof details === 'string') {
      try { details = JSON.parse(details); } catch (e) { details = {}; }
    }

    if (!details || !Array.isArray(details.installments)) {
      return res.status(400).json({ success: false, message: 'Ingen afdragsordning fundet for denne ordre.' });
    }

    const idx = parseInt(installmentIndex);
    if (isNaN(idx) || idx < 0 || idx >= details.installments.length) {
      return res.status(400).json({ success: false, message: 'Ugyldigt rate-indeks angivet.' });
    }

    const targetInstallment = details.installments[idx];
    targetInstallment.status = status;
    targetInstallment.paidAt = paidAt ? new Date(paidAt).toISOString() : new Date().toISOString();

    await prisma.order.update({
      where: { id: order.id },
      data: {
        installmentDetails: JSON.stringify(details)
      }
    });

    return res.status(200).json({
      success: true,
      message: `${targetInstallment.label || `Rate ${idx + 1}`} er nu markeret som Betalt.`,
      installment: targetInstallment,
      installmentIndex: idx
    });
  } catch (error) {
    console.error('Error in markInstallmentPaid:', error);
    return res.status(500).json({ success: false, message: error.message || 'Fejl under opdatering af rate' });
  }
};

// In-memory debounce lock to prevent accidental duplicate sends from rapid clicks
const activeLinkDispatches = new Map();

/**
 * Manually send installment payment link email to customer from admin dashboard
 */
exports.sendInstallmentPaymentLink = async (req, res) => {
  try {
    const { id } = req.params;
    const { installmentIndex, recipientEmail } = req.body;

    const order = await prisma.order.findUnique({
      where: { id: parseInt(id) }
    });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Ordre ikke fundet' });
    }

    let details = order.installmentDetails;
    if (typeof details === 'string') {
      try { details = JSON.parse(details); } catch (e) { details = {}; }
    }

    if (!details || !Array.isArray(details.installments)) {
      return res.status(400).json({ success: false, message: 'Ingen afdragsordning fundet for denne ordre.' });
    }

    const idx = parseInt(installmentIndex);
    if (isNaN(idx) || idx < 0 || idx >= details.installments.length) {
      return res.status(400).json({ success: false, message: 'Ugyldigt rate-indeks angivet.' });
    }

    const targetInstallment = details.installments[idx];
    const isPaid = String(targetInstallment.status || '').toLowerCase() === 'paid';
    if (isPaid) {
      return res.status(400).json({
        success: false,
        message: 'Denne rate er allerede betalt. Brug i stedet gensend kvittering.'
      });
    }

    // Debounce check: prevent duplicate send if triggered within last 5 seconds for the same order & installment
    const dispatchKey = `${order.id}_${idx}`;
    const now = Date.now();
    const lastSent = activeLinkDispatches.get(dispatchKey);
    if (lastSent && (now - lastSent) < 5000) {
      console.warn(`[sendInstallmentPaymentLink] Blocked duplicate trigger for ${dispatchKey} (${now - lastSent}ms ago)`);
      return res.status(200).json({
        success: true,
        message: `Betalingslink for ${targetInstallment.label || `Rate ${idx + 1}`} er allerede sendt`,
        recipient: recipientEmail || order.customerEmail,
        alreadySent: true
      });
    }
    activeLinkDispatches.set(dispatchKey, now);

    // Housekeeping: prevent memory leak
    if (activeLinkDispatches.size > 500) {
      const cutoff = now - 60000;
      for (const [k, v] of activeLinkDispatches.entries()) {
        if (v < cutoff) activeLinkDispatches.delete(k);
      }
    }

    // Determine target recipient email
    const targetEmail = (recipientEmail || order.customerEmail || '').trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      return res.status(400).json({
        success: false,
        message: 'Indtast venligst en gyldig modtager e-mailadresse.'
      });
    }

    // Determine protocol and host for payment link
    const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
    const host = req.headers['x-forwarded-host'] || req.get('host') || 'localhost';
    const rawUrl = process.env.API_BASE_URL || process.env.VITE_API_BASE_URL || `${protocol}://${host}`;
    const apiRoot = rawUrl.endsWith('/api') ? rawUrl : `${rawUrl.replace(/\/$/, '')}/api`;
    const frontendParam = (details && details.frontendUrl) ? `&frontendUrl=${encodeURIComponent(details.frontendUrl)}` : '';
    const paymentLink = `${apiRoot}/sendEmail/pay-installment?orderId=${order.id}&installmentIndex=${idx}${frontendParam}`;

    const { buildInstallmentPaymentRequestEmail } = require('./sendEmail.controller');
    const emailData = buildInstallmentPaymentRequestEmail({
      order,
      installment: targetInstallment,
      installmentIndex: idx,
      paymentLink
    });

    const subject = emailData?.subject || `Din næste rate for ordre ${order.orderNumber} er klar til betaling`;
    const html = emailData?.html;

    const { getTransporter } = require('../utils/mailer');
    const transporter = getTransporter();

    // Send mail - mailer.js automatically writes one clean record to prisma.emailLog with __logMeta
    await transporter.sendMail({
      from: `"Studentlife" <${process.env.EMAIL_USER || 'info@studentlife.dk'}>`,
      to: targetEmail,
      subject: subject,
      html: html,
      __logMeta: {
        orderNumber: order.orderNumber,
        type: 'installment_payment_link',
        installmentIndex: idx
      }
    });

    return res.status(200).json({
      success: true,
      message: `Betalingslink for ${targetInstallment.label || `Rate ${idx + 1}`} er sendt til ${targetEmail}`,
      recipient: targetEmail,
      paymentLink,
      installmentLabel: targetInstallment.label || `Rate ${idx + 1}`,
      amount: targetInstallment.amount
    });
  } catch (error) {
    console.error('Error in sendInstallmentPaymentLink:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Fejl under afsendelse af betalingslink'
    });
  }
};

const generateGlsLabel = async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    let custDetails = order.customerDetails;
    if (typeof custDetails === 'string') {
      try { custDetails = JSON.parse(custDetails); } catch { custDetails = {}; }
    } else if (!custDetails || typeof custDetails !== 'object') {
      custDetails = {};
    } else {
      custDetails = { ...custDetails };
    }

    if (custDetails._gls?.trackingNumber) {
      return res.status(200).json({
        message: 'GLS label already exists for this order',
        gls: custDetails._gls,
        alreadyExists: true,
      });
    }

    if (req.body?.parcelShopId) {
      custDetails.parcelShopId = String(req.body.parcelShopId).trim();
    }
    if (req.body?.parcelShopName) {
      custDetails.parcelShopName = String(req.body.parcelShopName).trim();
    }

    const glsData = await createShipmentForOrder(order, custDetails);
    custDetails._gls = glsData;
    delete custDetails._glsError;
    if (!Array.isArray(custDetails._history)) custDetails._history = [];
    custDetails._history.unshift({
      id: `hist_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      timestamp: new Date().toISOString(),
      type: 'GLS_SHIPMENT',
      badge: 'GLS Label Created',
      title: `GLS forsendelse oprettet (${glsData.trackingNumber})`,
      description: `Trackingnummer: ${glsData.trackingNumber} | Service: ${glsData.serviceType}`,
      performedBy: req.user?.name || req.user?.email || 'Admin',
    });

    await prisma.order.update({
      where: { id: order.id },
      data: { customerDetails: JSON.stringify(custDetails) },
    });

    if (req.body?.sendEmail && order.customerEmail) {
      const { sendOrderEmail } = require('../services/core.service');
      const { subject, html } = buildGlsShippingNotificationEmail({
        order,
        customerDetails: custDetails,
        glsData,
      });
      sendOrderEmail(order.customerEmail, subject, html, order.orderNumber).catch((err) => {
        console.error('Failed to send Danish GLS shipping email:', err);
      });
    }

    return res.status(200).json({
      message: 'GLS shipping label created successfully',
      gls: glsData,
    });
  } catch (error) {
    console.error('Error in generateGlsLabel:', error);
    return res.status(500).json({ message: error.message || 'Failed to generate GLS label' });
  }
};

const downloadGlsLabel = async (req, res) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    let custDetails = order.customerDetails;
    if (typeof custDetails === 'string') {
      try { custDetails = JSON.parse(custDetails); } catch { custDetails = {}; }
    }
    const gls = custDetails?._gls;
    if (!gls) {
      return res.status(404).json({ message: 'No GLS label found for this order' });
    }

    const fileName = gls.labelFileName || `GLS-${order.orderNumber}.pdf`;
    let pdfBuffer = null;

    if (gls.labelBase64) {
      pdfBuffer = Buffer.from(gls.labelBase64, 'base64');
    } else if (gls.labelFileName) {
      const fs = require('fs');
      const path = require('path');
      const diskPath = path.join(GLS_LABELS_DIR, gls.labelFileName);
      if (fs.existsSync(diskPath)) {
        pdfBuffer = fs.readFileSync(diskPath);
      }
    }

    if (!pdfBuffer) {
      return res.status(404).json({ message: 'GLS label PDF data not available' });
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
    return res.send(pdfBuffer);
  } catch (error) {
    console.error('Error in downloadGlsLabel:', error);
    return res.status(500).json({ message: 'Failed to download GLS label' });
  }
};

const getGlsParcelShops = async (req, res) => {
  try {
    const { street = '', zipcode = '', countryCode = 'DK', amount = 8 } = req.query;
    if (!zipcode) {
      return res.status(400).json({ message: 'zipcode is required' });
    }
    const shops = await searchParcelShops({ street, zipcode, countryCode, amount });
    return res.status(200).json({ shops });
  } catch (error) {
    console.error('Error in getGlsParcelShops:', error);
    return res.status(500).json({ message: error.message || 'Failed to fetch GLS ParcelShops' });
  }
};

const createManualOrder = async (req, res) => {
  try {
    const {
      orderNumber,
      orderScope = 'full', // 'full' | 'top_cover' | 'cap_base'
      program = 'STX',
      packageName = 'standard',
      customerEmail = '',
      customerDetails = {},
      selectedOptions = {},
      totalPrice = 0,
      statusId,
    } = req.body;

    const cleanOrderNumber = String(orderNumber || '').trim();
    if (!cleanOrderNumber) {
      return res.status(400).json({ message: 'Order number / reference is required' });
    }

    // Map selectedOptions according to orderScope so manufacturer Excel export maps cleanly
    const rawOpts = typeof selectedOptions === 'string'
      ? JSON.parse(selectedOptions || '{}')
      : (selectedOptions || {});

    let normalizedOptions = {};
    if (orderScope === 'top_cover') {
      // Place top cover details ONLY under Extra Cover (EKSTRABETRÆK)
      const ekstra = {
        ...(rawOpts.EKSTRABETRÆK || {}),
        Tilvælg: 'Yes',
      };
      normalizedOptions = {
        KOKARDE: {},
        UDDANNELSESBÅND: {},
        BRODERI: {},
        BETRÆK: {},
        SKYGGE: {},
        FOER: {},
        EKSTRABETRÆK: ekstra,
        TILBEHØR: {},
        STØRRELSE: {},
      };
    } else if (orderScope === 'cap_base') {
      // Keep ONLY base/bottom fields (Size, Band, Brim/Skygge, Lining/Foer, Back/School Embroidery)
      const baseBroderi = { ...(rawOpts.BRODERI || {}) };
      delete baseBroderi['Top broderi'];
      delete baseBroderi['Top broderi farve'];
      normalizedOptions = {
        KOKARDE: {},
        UDDANNELSESBÅND: rawOpts.UDDANNELSESBÅND || {},
        BRODERI: baseBroderi,
        BETRÆK: {},
        SKYGGE: rawOpts.SKYGGE || {},
        FOER: rawOpts.FOER || {},
        EKSTRABETRÆK: {},
        TILBEHØR: {},
        STØRRELSE: rawOpts.STØRRELSE || {},
      };
    } else {
      normalizedOptions = {
        KOKARDE: rawOpts.KOKARDE || {},
        UDDANNELSESBÅND: rawOpts.UDDANNELSESBÅND || {},
        BRODERI: rawOpts.BRODERI || {},
        BETRÆK: rawOpts.BETRÆK || {},
        SKYGGE: rawOpts.SKYGGE || {},
        FOER: rawOpts.FOER || {},
        EKSTRABETRÆK: rawOpts.EKSTRABETRÆK || {},
        TILBEHØR: rawOpts.TILBEHØR || {},
        STØRRELSE: rawOpts.STØRRELSE || {},
      };
    }

    const scopeLabelMap = {
      full: 'Completely new cap (Helt ny hue)',
      top_cover: 'New top cover only (Topbetræk -> Extra Cover)',
      cap_base: 'New cap base/bottom only (Huebund)',
    };

    const custObj = typeof customerDetails === 'string'
      ? JSON.parse(customerDetails || '{}')
      : { ...(customerDetails || {}) };

    custObj._manualOrderScope = orderScope;
    custObj._history = [
      {
        id: `hist_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        timestamp: new Date().toISOString(),
        type: 'MANUAL_ORDER',
        badge: 'Manual Order',
        title: `Manuel ordre oprettet (${scopeLabelMap[orderScope] || orderScope})`,
        description: `Ordre #${cleanOrderNumber} oprettet manuelt i dashboardet.`,
        performedBy: req.user?.name || req.user?.email || 'Admin',
      },
    ];

    let resolvedStatusId = statusId ? parseInt(statusId, 10) : null;
    let resolvedStatusName = 'PENDING';
    if (resolvedStatusId) {
      const st = await prisma.orderStatus.findUnique({ where: { id: resolvedStatusId } });
      if (st) {
        resolvedStatusName = st.name.toUpperCase().replace(/\s+/g, '_');
      } else {
        resolvedStatusId = null;
      }
    }
    if (!resolvedStatusId) {
      const defaultSt = await prisma.orderStatus.findFirst({ orderBy: { sortOrder: 'asc' } });
      if (defaultSt) {
        resolvedStatusId = defaultSt.id;
        resolvedStatusName = defaultSt.name.toUpperCase().replace(/\s+/g, '_');
      }
    }

    const created = await prisma.order.create({
      data: {
        orderNumber: cleanOrderNumber,
        customerEmail: String(customerEmail || custObj.email || 'manual@studentlife.dk').trim(),
        customerDetails: JSON.stringify(custObj),
        selectedOptions: JSON.stringify(normalizedOptions),
        totalPrice: parseFloat(totalPrice) || 0,
        currency: 'DKK',
        program: String(program || 'STX'),
        packageName: String(packageName || 'standard'),
        status: resolvedStatusName,
        statusId: resolvedStatusId,
      },
      include: {
        orderStatus: true,
        customer: true,
      },
    });

    return res.status(201).json(created);
  } catch (error) {
    console.error('Error in createManualOrder:', error);
    return res.status(500).json({ message: error.message || 'Failed to create manual order' });
  }
};

module.exports = {
  getOrders,
  getOrderById,
  createManualOrder,
  updateOrderStatus,
  bulkUpdateOrderStatus,
  bulkDeleteOrders,
  updateOrder,
  deleteOrder,
  resendOrderEmails,
  resendInstallmentEmail,
  markInstallmentPaid: exports.markInstallmentPaid,
  sendInstallmentPaymentLink: exports.sendInstallmentPaymentLink,
  processSingleOrderStatusUpdate,
  generateGlsLabel,
  downloadGlsLabel,
  getGlsParcelShops,
};
