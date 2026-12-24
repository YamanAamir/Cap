const express = require('express');
const router = express.Router();
const orderController = require('../controllers/order.controller');
const { verifyToken } = require('../middleware/auth.middleware');

router.get('/gls/parcelshops', orderController.getGlsParcelShops);
router.get('/', verifyToken, orderController.getOrders);
router.post('/manual', verifyToken, orderController.createManualOrder);
router.post('/bulk-status', verifyToken, orderController.bulkUpdateOrderStatus);
router.post('/bulk-delete', verifyToken, orderController.bulkDeleteOrders);
router.get('/:id/gls-label', verifyToken, orderController.downloadGlsLabel);
router.post('/:id/gls-label', verifyToken, orderController.generateGlsLabel);
router.get('/:id', verifyToken, orderController.getOrderById);
router.patch('/:id/status', verifyToken, orderController.updateOrderStatus);
router.post('/:id/resend-email', verifyToken, orderController.resendOrderEmails);
router.post('/:id/resend-installment-email', verifyToken, orderController.resendInstallmentEmail);
router.post('/:id/send-installment-link', verifyToken, orderController.sendInstallmentPaymentLink);
router.post('/:id/mark-installment-paid', verifyToken, orderController.markInstallmentPaid);
router.put('/:id', verifyToken, orderController.updateOrder);
router.delete('/:id', verifyToken, orderController.deleteOrder);

module.exports = router;
