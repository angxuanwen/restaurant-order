const express = require('express');
const router = express.Router();
const db = require('../config/database');

// Create a new order with SST calculation
router.post('/', async (req, res) => {
  try {
    const { items, userId } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Items are required' });
    }

    // Get menu items details
    const itemIds = items.map(item => item.id);
    const [menuItems] = await db.execute(`
      SELECT * FROM menu_items WHERE id IN (${itemIds.map(() => '?').join(',')})
    `, itemIds);

    if (menuItems.length !== itemIds.length) {
      return res.status(400).json({ success: false, message: 'Some items not found' });
    }

    // Calculate order totals with SST
    const orderCalculation = calculateOrderWithSST(menuItems, items);

    // Create order
    const [result] = await db.execute(`
      INSERT INTO orders (user_id, items, subtotal, sst_amount, total_price, status)
      VALUES (?, ?, ?, ?, ?, 'pending')
    `, [
      userId || null,
      JSON.stringify(items),
      orderCalculation.subtotal,
      orderCalculation.sstAmount,
      orderCalculation.totalPrice
    ]);

    const orderId = result.insertId;

    // Update popularity scores for ordered items
    for (const item of items) {
      await db.execute(`
        UPDATE menu_items 
        SET popularity_score = popularity_score + ? 
        WHERE id = ?
      `, [item.quantity || 1, item.id]);
    }

    // Emit real-time update
    const io = req.app.get('io');
    io.to('menu-updates').emit('order-created', { 
      orderId, 
      items: items.map(item => ({ id: item.id, quantity: item.quantity || 1 }))
    });

    res.json({
      success: true,
      data: {
        orderId,
        ...orderCalculation,
        items: menuItems.map(item => ({
          ...item,
          nutrition_tags: JSON.parse(item.nutrition_tags),
          quantity: items.find(orderItem => orderItem.id === item.id)?.quantity || 1
        })),
        status: 'pending'
      }
    });

  } catch (error) {
    console.error('Error creating order:', error);
    res.status(500).json({ success: false, message: 'Error creating order' });
  }
});

// Get all orders for a user
router.get('/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { status } = req.query;

    let query = `
      SELECT * FROM orders WHERE user_id = ?
    `;
    const params = [userId];

    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }

    query += ' ORDER BY created_at DESC';

    const [orders] = await db.execute(query, params);

    // Get detailed order information
    const detailedOrders = await Promise.all(
      orders.map(async (order) => {
        const orderItems = JSON.parse(order.items);
        const itemIds = orderItems.map(item => item.id);
        
        const [menuItems] = await db.execute(`
          SELECT * FROM menu_items WHERE id IN (${itemIds.map(() => '?').join(',')})
        `, itemIds);

        return {
          ...order,
          items: menuItems.map(item => ({
            ...item,
            nutrition_tags: JSON.parse(item.nutrition_tags),
            quantity: orderItems.find(orderItem => orderItem.id === item.id)?.quantity || 1
          }))
        };
      })
    );

    res.json({
      success: true,
      data: detailedOrders
    });

  } catch (error) {
    console.error('Error fetching user orders:', error);
    res.status(500).json({ success: false, message: 'Error fetching orders' });
  }
});

// Get order by ID
router.get('/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;

    const [orders] = await db.execute(`
      SELECT * FROM orders WHERE id = ?
    `, [orderId]);

    if (orders.length === 0) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const order = orders[0];
    const orderItems = JSON.parse(order.items);
    const itemIds = orderItems.map(item => item.id);

    const [menuItems] = await db.execute(`
      SELECT * FROM menu_items WHERE id IN (${itemIds.map(() => '?').join(',')})
    `, itemIds);

    const detailedOrder = {
      ...order,
      items: menuItems.map(item => ({
        ...item,
        nutrition_tags: JSON.parse(item.nutrition_tags),
        quantity: orderItems.find(orderItem => orderItem.id === item.id)?.quantity || 1
      }))
    };

    res.json({
      success: true,
      data: detailedOrder
    });

  } catch (error) {
    console.error('Error fetching order:', error);
    res.status(500).json({ success: false, message: 'Error fetching order' });
  }
});

// Update order status
router.patch('/:orderId/status', async (req, res) => {
  try {
    const { orderId } = req.params;
    const { status } = req.body;

    const validStatuses = ['pending', 'confirmed', 'preparing', 'ready', 'delivered', 'cancelled'];
    
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    await db.execute(`
      UPDATE orders SET status = ? WHERE id = ?
    `, [status, orderId]);

    // Emit real-time update
    const io = req.app.get('io');
    io.to('menu-updates').emit('order-status-updated', { orderId, status });

    res.json({
      success: true,
      message: 'Order status updated successfully'
    });

  } catch (error) {
    console.error('Error updating order status:', error);
    res.status(500).json({ success: false, message: 'Error updating order status' });
  }
});

// Get order statistics
router.get('/stats/overview', async (req, res) => {
  try {
    const [totalOrders] = await db.execute(`
      SELECT COUNT(*) as total FROM orders
    `);

    const [totalRevenue] = await db.execute(`
      SELECT SUM(total_price) as total FROM orders WHERE status != 'cancelled'
    `);

    const [statusCounts] = await db.execute(`
      SELECT status, COUNT(*) as count 
      FROM orders 
      GROUP BY status
    `);

    const [popularItems] = await db.execute(`
      SELECT id, name, popularity_score 
      FROM menu_items 
      ORDER BY popularity_score DESC 
      LIMIT 5
    `);

    res.json({
      success: true,
      data: {
        totalOrders: totalOrders[0].total,
        totalRevenue: totalRevenue[0].total || 0,
        statusBreakdown: statusCounts,
        popularItems: popularItems.map(item => ({
          ...item,
          nutrition_tags: JSON.parse(item.nutrition_tags)
        }))
      }
    });

  } catch (error) {
    console.error('Error fetching order statistics:', error);
    res.status(500).json({ success: false, message: 'Error fetching statistics' });
  }
});

// Calculate order with SST breakdown
function calculateOrderWithSST(menuItems, orderItems) {
  let subtotal = 0;
  let sstAmount = 0;
  let sstBreakdown = [];

  // Calculate subtotal and SST for each item
  for (const orderItem of orderItems) {
    const menuItem = menuItems.find(item => item.id === orderItem.id);
    if (!menuItem) continue;

    const quantity = orderItem.quantity || 1;
    const itemSubtotal = parseFloat(menuItem.price) * quantity;
    subtotal += itemSubtotal;

    // Apply SST only to applicable items
    if (menuItem.is_sst_applicable) {
      const itemSST = itemSubtotal * 0.06; // 6% SST
      sstAmount += itemSST;
      sstBreakdown.push({
        itemId: menuItem.id,
        itemName: menuItem.name,
        quantity: quantity,
        subtotal: itemSubtotal,
        sstAmount: itemSST
      });
    }
  }

  const totalPrice = subtotal + sstAmount;

  return {
    subtotal: parseFloat(subtotal.toFixed(2)),
    sstAmount: parseFloat(sstAmount.toFixed(2)),
    totalPrice: parseFloat(totalPrice.toFixed(2)),
    sstBreakdown: sstBreakdown,
    sstRate: 0.06,
    sstPercentage: '6%'
  };
}

// Get SST calculation for items (for preview)
router.post('/calculate-sst', async (req, res) => {
  try {
    const { items } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Items are required' });
    }

    const itemIds = items.map(item => item.id);
    const [menuItems] = await db.execute(`
      SELECT * FROM menu_items WHERE id IN (${itemIds.map(() => '?').join(',')})
    `, itemIds);

    if (menuItems.length !== itemIds.length) {
      return res.status(400).json({ success: false, message: 'Some items not found' });
    }

    const calculation = calculateOrderWithSST(menuItems, items);

    res.json({
      success: true,
      data: {
        ...calculation,
        items: menuItems.map(item => ({
          ...item,
          nutrition_tags: JSON.parse(item.nutrition_tags),
          quantity: items.find(orderItem => orderItem.id === item.id)?.quantity || 1
        }))
      }
    });

  } catch (error) {
    console.error('Error calculating SST:', error);
    res.status(500).json({ success: false, message: 'Error calculating SST' });
  }
});

module.exports = router; 