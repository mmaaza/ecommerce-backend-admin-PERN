const express = require('express');
const { body, validationResult } = require('express-validator');
const { Order, OrderItem, Product, ProductVariant, User, Address } = require('../models');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { sequelize } = require('../config/database');

const router = express.Router();

/**
 * @route   GET /api/orders
 * @desc    Get orders (all for admin, user's orders for customer)
 * @access  Private
 */
router.get('/', authenticate, async (req, res) => {
  try {
    const { page = 1, limit = 10, status, search, dateRange } = req.query;
    
    // Build where clause
    const where = {};
    
    // If user is not admin, only show their orders
    if (req.user.role !== 'admin') {
      where.userId = req.user.id;
    }
    
    // Add status filter
    if (status) {
      where.status = status;
    }
    
    // Add search filter for order number
    if (search) {
      where.orderNumber = {
        [sequelize.Op.iLike]: `%${search}%`
      };
    }
    
    // Add date range filter
    if (dateRange) {
      const now = new Date();
      let startDate;
      
      switch (dateRange) {
        case 'today':
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          break;
        case 'week':
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case 'month':
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
          break;
        case 'quarter':
          startDate = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
          break;
        case 'year':
          startDate = new Date(now.getFullYear(), 0, 1);
          break;
      }
      
      if (startDate) {
        where.createdAt = {
          [sequelize.Op.gte]: startDate
        };
      }
    }

        const { count, rows: orders } = await Order.findAndCountAll({
      where,
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'firstName', 'lastName', 'email']
        },
        {
          model: OrderItem,
          as: 'items',
          include: [
            {
              model: Product,
              as: 'product',
              attributes: ['id', 'name', 'slug']
            },
            {
              model: ProductVariant,
              as: 'variant',
              attributes: ['id', 'name']
            }
          ]
        }
      ],
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset: (parseInt(page) - 1) * parseInt(limit)
    });

    const totalPages = Math.ceil(count / parseInt(limit));
    const hasNextPage = parseInt(page) < totalPages;
    const hasPrevPage = parseInt(page) > 1;

    res.json({
      success: true,
      data: {
        orders,
        pagination: {
          currentPage: parseInt(page),
          totalPages,
          totalItems: count,
          itemsPerPage: parseInt(limit),
          hasNextPage,
          hasPrevPage
        }
      }
    });
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get orders'
    });
  }
});

/**
 * @route   GET /api/orders/:id
 * @desc    Get single order by ID
 * @access  Private
 */
router.get('/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Build where clause - admins can view any order, customers only their own
    const where = { id };
    if (req.user.role !== 'admin') {
      where.userId = req.user.id;
    }

    const order = await Order.findOne({
      where,
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'firstName', 'lastName', 'email']
        },
        {
          model: OrderItem,
          as: 'items',
          include: [
            {
              model: Product,
              as: 'product',
              attributes: ['id', 'name', 'slug', 'description']
            },
            {
              model: ProductVariant,
              as: 'variant',
              attributes: ['id', 'name', 'attributes']
            }
          ]
        }
      ]
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        error: 'Order not found'
      });
    }

    res.json({
      success: true,
      data: order
    });
  } catch (error) {
    console.error('Get order error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get order'
    });
  }
});

/**
 * @route   POST /api/orders
 * @desc    Create a new order
 * @access  Private
 */
router.post('/', authenticate, [
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.productId').isUUID().withMessage('Valid product ID is required'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  body('items.*.variantId').optional().isUUID(),
  body('shippingAddress').isObject().withMessage('Shipping address is required'),
  body('billingAddress').isObject().withMessage('Billing address is required'),
  body('paymentMethod').trim().notEmpty().withMessage('Payment method is required'),
  body('notes').optional().trim()
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: errors.array()
      });
    }

    const {
      items,
      shippingAddress,
      billingAddress,
      paymentMethod,
      notes
    } = req.body;

    const userId = req.user.id;

    // Validate items and calculate totals
    let subtotal = 0;
    const orderItems = [];

    for (const item of items) {
      const product = await Product.findByPk(item.productId);
      if (!product || !product.isActive) {
        return res.status(400).json({
          success: false,
          error: `Product ${item.productId} not found or inactive`
        });
      }

      let variant = null;
      if (item.variantId) {
        variant = await ProductVariant.findOne({
          where: { id: item.variantId, productId: item.productId }
        });
        if (!variant) {
          return res.status(400).json({
            success: false,
            error: `Product variant ${item.variantId} not found`
          });
        }
      }

      // Check stock
      const availableQuantity = variant ? variant.quantity : product.quantity;
      if (product.trackQuantity && availableQuantity < item.quantity) {
        return res.status(400).json({
          success: false,
          error: `Insufficient stock for product ${product.name}`
        });
      }

      const price = variant ? variant.price : product.price;
      const total = price * item.quantity;
      subtotal += total;

      orderItems.push({
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
        price,
        total,
        productName: product.name,
        variantName: variant ? variant.name : null,
        sku: variant ? variant.sku : product.sku,
        weight: variant ? variant.weight : product.weight,
        attributes: variant ? variant.attributes : null
      });
    }

    // Calculate totals
    const taxAmount = subtotal * 0.1; // 10% tax (configurable)
    const shippingAmount = 10.00; // Fixed shipping (configurable)
    const total = subtotal + taxAmount + shippingAmount;

    // Create order
    const order = await Order.create({
      userId,
      status: 'pending',
      subtotal,
      taxAmount,
      shippingAmount,
      total,
      currency: 'USD',
      paymentStatus: 'pending',
      paymentMethod,
      shippingAddress,
      billingAddress,
      notes
    });

    // Create order items
    for (const item of orderItems) {
      await OrderItem.create({
        orderId: order.id,
        ...item
      });
    }

    // Update product/variant quantities
    for (const item of items) {
      const product = await Product.findByPk(item.productId);
      if (product.trackQuantity) {
        await product.update({
          quantity: product.quantity - item.quantity
        });
      }

      if (item.variantId) {
        const variant = await ProductVariant.findByPk(item.variantId);
        if (variant) {
          await variant.update({
            quantity: variant.quantity - item.quantity
          });
        }
      }
    }

    res.status(201).json({
      success: true,
      message: 'Order created successfully',
      data: order
    });
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create order'
    });
  }
});

/**
 * @route   PATCH /api/orders/bulk/status
 * @desc    Update multiple orders status (Admin only)
 * @access  Private (Admin)
 */
router.patch('/bulk/status', authenticate, requireAdmin, [
  body('orderIds').isArray({ min: 1 }).withMessage('At least one order ID is required'),
  body('status').isIn(['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded']).withMessage('Invalid status')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: errors.array()
      });
    }

    const { orderIds, status } = req.body;

    // Update all orders
    const updateData = { status };
    
    if (status === 'shipped') {
      updateData.shippedAt = new Date();
    } else if (status === 'delivered') {
      updateData.deliveredAt = new Date();
    }

    const [updatedCount] = await Order.update(updateData, {
      where: {
        id: orderIds
      }
    });

    res.json({
      success: true,
      message: `Updated ${updatedCount} orders successfully`,
      data: { updatedCount }
    });
  } catch (error) {
    console.error('Bulk update order status error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update orders status'
    });
  }
});

/**
 * @route   PATCH /api/orders/:id/status
 * @desc    Update order status (Admin only)
 * @access  Private (Admin)
 */
router.patch('/:id/status', authenticate, requireAdmin, [
  body('status').isIn(['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded']).withMessage('Invalid status')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: errors.array()
      });
    }

    const { id } = req.params;
    const { status } = req.body;

    const order = await Order.findByPk(id);
    if (!order) {
      return res.status(404).json({
        success: false,
        error: 'Order not found'
      });
    }

    // Update order status
    const updateData = { status };
    
    if (status === 'shipped') {
      updateData.shippedAt = new Date();
    } else if (status === 'delivered') {
      updateData.deliveredAt = new Date();
    }

    await order.update(updateData);

    res.json({
      success: true,
      message: 'Order status updated successfully',
      data: order
    });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update order status'
    });
  }
});

/**
 * @route   GET /api/orders/:id/tracking
 * @desc    Get order tracking information
 * @access  Private
 */
router.get('/:id/tracking', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const order = await Order.findOne({
      where: { id, userId },
      attributes: ['id', 'orderNumber', 'status', 'trackingNumber', 'shippedAt', 'deliveredAt']
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        error: 'Order not found'
      });
    }

    res.json({
      success: true,
      data: order
    });
  } catch (error) {
    console.error('Get order tracking error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get order tracking'
    });
  }
});

module.exports = router; 