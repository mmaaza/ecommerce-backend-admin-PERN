import React, { useState, useEffect } from 'react';
import {
  CurrencyDollarIcon,
  ShoppingCartIcon,
  UsersIcon,
  CubeIcon,
  ArrowTrendingUpIcon,
  ArrowTrendingDownIcon,
} from '@heroicons/react/24/outline';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { formatCurrency, formatDate } from '../utils/helpers';

const Dashboard = () => {
  const [stats, setStats] = useState({
    totalSales: 0,
    totalOrders: 0,
    totalCustomers: 0,
    totalProducts: 0,
    salesGrowth: 0,
    ordersGrowth: 0,
  });

  const [recentOrders, setRecentOrders] = useState([]);
  const [salesData, setSalesData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Simulate loading dashboard data
    const loadDashboardData = async () => {
      setLoading(true);
      
      // Simulate API calls
      setTimeout(() => {
        setStats({
          totalSales: 125000,
          totalOrders: 1250,
          totalCustomers: 850,
          totalProducts: 320,
          salesGrowth: 12.5,
          ordersGrowth: 8.2,
        });

        setRecentOrders([
          {
            id: 1,
            orderNumber: 'ORD-001',
            customer: 'John Doe',
            amount: 299.99,
            status: 'delivered',
            date: '2024-01-15',
          },
          {
            id: 2,
            orderNumber: 'ORD-002',
            customer: 'Jane Smith',
            amount: 149.99,
            status: 'processing',
            date: '2024-01-14',
          },
          {
            id: 3,
            orderNumber: 'ORD-003',
            customer: 'Bob Johnson',
            amount: 89.99,
            status: 'shipped',
            date: '2024-01-13',
          },
        ]);

        setSalesData([
          { date: '2024-01-01', sales: 12000 },
          { date: '2024-01-02', sales: 15000 },
          { date: '2024-01-03', sales: 18000 },
          { date: '2024-01-04', sales: 14000 },
          { date: '2024-01-05', sales: 22000 },
          { date: '2024-01-06', sales: 19000 },
          { date: '2024-01-07', sales: 25000 },
        ]);

        setLoading(false);
      }, 1000);
    };

    loadDashboardData();
  }, []);

  const statCards = [
    {
      name: 'Total Sales',
      value: formatCurrency(stats.totalSales),
      icon: CurrencyDollarIcon,
      change: stats.salesGrowth,
      changeType: 'increase',
    },
    {
      name: 'Total Orders',
      value: stats.totalOrders.toLocaleString(),
      icon: ShoppingCartIcon,
      change: stats.ordersGrowth,
      changeType: 'increase',
    },
    {
      name: 'Total Customers',
      value: stats.totalCustomers.toLocaleString(),
      icon: UsersIcon,
      change: 5.2,
      changeType: 'increase',
    },
    {
      name: 'Total Products',
      value: stats.totalProducts.toLocaleString(),
      icon: CubeIcon,
      change: 2.1,
      changeType: 'increase',
    },
  ];

  const getStatusColor = (status) => {
    const colors = {
      delivered: 'bg-green-100 text-green-800',
      processing: 'bg-yellow-100 text-yellow-800',
      shipped: 'bg-blue-100 text-blue-800',
      cancelled: 'bg-red-100 text-red-800',
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Dashboard</h1>
        <p className="mt-1 text-sm text-gray-500">
          Overview of your ecommerce store performance
        </p>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <div
            key={stat.name}
            className="bg-white overflow-hidden shadow rounded-lg"
          >
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <stat.icon className="h-6 w-6 text-gray-400" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">
                      {stat.name}
                    </dt>
                    <dd className="text-lg font-medium text-gray-900">
                      {stat.value}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
            <div className="bg-gray-50 px-5 py-3">
              <div className="text-sm">
                <div className="flex items-center">
                  {stat.changeType === 'increase' ? (
                    <ArrowTrendingUpIcon className="h-4 w-4 text-green-400" />
                  ) : (
                    <ArrowTrendingDownIcon className="h-4 w-4 text-red-400" />
                  )}
                  <span
                    className={`ml-2 font-medium ${
                      stat.changeType === 'increase'
                        ? 'text-green-600'
                        : 'text-red-600'
                    }`}
                  >
                    {stat.change}%
                  </span>
                  <span className="ml-2 text-gray-500">from last month</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Charts and recent orders */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Sales chart */}
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Sales Overview</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={salesData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="date"
                  tickFormatter={(value) => formatDate(value, 'MMM dd')}
                />
                <YAxis />
                <Tooltip
                  labelFormatter={(value) => formatDate(value, 'MMM dd, yyyy')}
                  formatter={(value) => [formatCurrency(value), 'Sales']}
                />
                <Line
                  type="monotone"
                  dataKey="sales"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={{ fill: '#3b82f6', strokeWidth: 2, r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent orders */}
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Recent Orders</h3>
          <div className="space-y-4">
            {recentOrders.map((order) => (
              <div
                key={order.id}
                className="flex items-center justify-between p-4 border border-gray-200 rounded-lg"
              >
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-900">
                      {order.orderNumber}
                    </p>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(
                        order.status
                      )}`}
                    >
                      {order.status}
                    </span>
                  </div>
                  <p className="text-sm text-gray-500">{order.customer}</p>
                  <p className="text-sm text-gray-500">
                    {formatDate(order.date)}
                  </p>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-900">
                    {formatCurrency(order.amount)}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4">
            <button className="text-sm text-primary-600 hover:text-primary-500 font-medium">
              View all orders →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard; 