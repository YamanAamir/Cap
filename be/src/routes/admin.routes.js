const express = require('express');
const router = express.Router();
const adminController = require('../controllers/admin.controller');
const userController = require('../controllers/user.controller');
const settingsController = require('../controllers/settings.controller');
const installmentController = require('../controllers/installment.controller');
const installmentJobController = require('../controllers/installmentJob.controller');
const twoFactorController = require('../controllers/twofactor.controller');
const logController = require('../controllers/log.controller');
const paymentReceiptController = require('../controllers/paymentReceipt.controller');
const { verifyToken, isAdmin, isAdminOrProduction } = require('../middleware/auth.middleware');


const admin = [verifyToken, isAdmin];
const adminOrProduction = [verifyToken, isAdminOrProduction];

router.get('/dashboard/stats', admin, adminController.getStats);

router.get('/users', admin, userController.getUsers);
router.post('/users', admin, userController.createUser);
router.put('/users/:id', admin, userController.updateUser);
router.delete('/users/:id', admin, userController.deleteUser);

router.get('/customers', admin, adminController.getCustomers);
router.get('/customers/:id', admin, adminController.getCustomerById);
router.put('/customers/:id', admin, adminController.updateCustomer);
router.delete('/customers/:id', admin, adminController.deleteCustomer);

router.get('/order-statuses', adminOrProduction, adminController.getOrderStatuses);
router.post('/order-statuses', admin, adminController.createOrderStatus);
router.patch('/order-statuses/:id', admin, adminController.updateOrderStatus);
router.delete('/order-statuses/:id', admin, adminController.deleteOrderStatus);

router.get('/discount-codes', admin, adminController.getDiscountCodes);
router.post('/discount-codes', admin, adminController.createDiscountCode);
router.put('/discount-codes/:id', admin, adminController.updateDiscountCode);
router.patch('/discount-codes/:id', admin, adminController.updateDiscountCode);
router.delete('/discount-codes/:id', admin, adminController.deleteDiscountCode);
router.get('/discount-settings', admin, adminController.getDiscountSettings);
router.put('/discount-settings', admin, adminController.updateDiscountSettings);
router.post('/discount-settings', admin, adminController.updateDiscountSettings);

router.get('/production/batches', admin, adminController.getProductionBatches);
router.get('/production/batches/:id', admin, adminController.getProductionBatch);
router.post('/production/generate', admin, adminController.generateProductionBatch);
router.post('/production/batches/:id/send', admin, adminController.sendProductionBatch);
router.delete('/production/batches/:id', admin, adminController.deleteProductionBatch);
router.get('/production/logs', admin, adminController.getDispatchLogs);

router.get('/sms/campaigns', admin, adminController.getSmsCampaigns);
router.get('/sms/campaigns/:slug', admin, adminController.getSmsCampaignBySlug);
router.post('/sms/campaigns', admin, adminController.createSmsCampaign);
router.patch('/sms/campaigns/:id', admin, adminController.updateSmsCampaign);
router.put('/sms/campaigns/:id', admin, adminController.updateSmsCampaign);
router.delete('/sms/campaigns/:id', admin, adminController.deleteSmsCampaign);
router.get('/sms/campaigns/:id/export', admin, adminController.exportCampaignNonPurchasers);
router.get('/sms/messages', admin, adminController.getSmsMessages);
router.patch('/sms/messages/:id', admin, adminController.updateSmsMessage);
router.put('/sms/messages/:id', admin, adminController.updateSmsMessage);
router.post('/sms/messages/:id/force-send', admin, adminController.forceSendSmsMessage);
router.delete('/sms/messages/:id', admin, adminController.deleteSmsMessage);
router.post('/sms/messages/delete-recipient', admin, adminController.deleteRecipientMessages);
router.post('/sms/recipient/update-phone', admin, adminController.updateRecipientPhone);

router.get('/excel/columns', admin, adminController.getExcelColumns);
router.post('/excel/columns', admin, adminController.createExcelColumn);
router.put('/excel/columns', admin, adminController.updateExcelColumns);
router.patch('/excel/columns/:id', admin, adminController.updateExcelColumn);
router.put('/excel/columns/:id', admin, adminController.updateExcelColumn);
router.delete('/excel/columns/:id', admin, adminController.deleteExcelColumn);

router.get('/email-templates', admin, adminController.getEmailTemplates);
router.post('/email-templates', admin, adminController.createEmailTemplate);
router.patch('/email-templates/:key', admin, adminController.updateEmailTemplate);
router.delete('/email-templates/:id', admin, adminController.deleteEmailTemplate);

// Settings
router.get('/settings', adminOrProduction, adminController.getSettings);
router.put('/settings', admin, adminController.updateSetting);
// Configurator Settings
router.get('/settings/configurator', admin, settingsController.getConfiguratorSettings);
router.put('/settings/configurator', admin, settingsController.updateConfiguratorSettings);
router.get('/settings/configurator/base-prices', settingsController.getBasePrices);

// Installment Plans
router.get('/installment-plans', admin, installmentController.getInstallmentPlans);
router.post('/installment-plans', admin, installmentController.createInstallmentPlan);
router.put('/installment-plans/:id', admin, installmentController.updateInstallmentPlan);
router.delete('/installment-plans/:id', admin, installmentController.deleteInstallmentPlan);

// Installment automation jobs
router.get('/installment-jobs', admin, installmentJobController.listJobs);
router.post('/installment-jobs', admin, installmentJobController.createJob);
router.get('/installment-jobs/logs', admin, installmentJobController.getJobLogs);
router.put('/installment-jobs/:id', admin, installmentJobController.updateJob);
router.post('/installment-jobs/:id/toggle', admin, installmentJobController.toggleJob);
router.get('/installment-jobs/:id/preview', admin, installmentJobController.previewJob);
router.post('/installment-jobs/:id/run', admin, installmentJobController.runJobNow);
router.delete('/installment-jobs/:id', admin, installmentJobController.deleteJob);

// Security & logs (super-admin only)
router.post('/users/:id/reset-2fa', admin, twoFactorController.adminResetUser2fa);
router.get('/audit-logs', admin, logController.getAuditLogs);
router.get('/login-history', admin, logController.getLoginHistory);
router.get('/email-logs', admin, logController.getEmailLogs);
router.post('/email-logs/resend-bulk', admin, logController.resendEmailsBulk);
router.get('/email-logs/:id', admin, logController.getEmailLog);
router.post('/email-logs/:id/resend', admin, logController.resendEmail);
router.get('/webhook-logs', admin, logController.getWebhookLogs);
router.get('/webhook-logs/:id', admin, logController.getWebhookLog);

// Payment Receipts & Tracking
router.get('/payment-receipts', admin, paymentReceiptController.getPaymentReceipts);
router.get('/payment-receipts/settings', admin, paymentReceiptController.getReceiptSettings);
router.put('/payment-receipts/settings', admin, paymentReceiptController.updateReceiptSettings);
router.post('/payment-receipts/settings', admin, paymentReceiptController.updateReceiptSettings);
router.get('/payment-receipts/:id', admin, paymentReceiptController.getPaymentReceiptById);
router.get('/payment-receipts/:id/preview', admin, paymentReceiptController.previewReceipt);
router.post('/payment-receipts/:id/resend', admin, paymentReceiptController.resendPaymentReceipt);

module.exports = router;
