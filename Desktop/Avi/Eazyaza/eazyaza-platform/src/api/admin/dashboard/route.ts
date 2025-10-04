import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { tenantContextMiddleware, requireTenantAccess } from "../../../middlewares/tenant-context.middleware"
import { MultiTenantProductService } from "../../../services/multi-tenant-product.service"
import { MultiTenantOrderService } from "../../../services/multi-tenant-order.service"
import { MultiTenantCustomerService } from "../../../services/multi-tenant-customer.service"

/**
 * Multi-tenant Dashboard API
 * Provides comprehensive analytics and data for the current tenant
 * This endpoint demonstrates the multi-tenant functionality
 */

export const GET = [
  tenantContextMiddleware,
  requireTenantAccess,
  async (req: MedusaRequest, res: MedusaResponse) => {
    try {
      // Get all our multi-tenant services
      const multiTenantProductService = req.scope.resolve("multiTenantProductService") as MultiTenantProductService
      const multiTenantOrderService = req.scope.resolve("multiTenantOrderService") as MultiTenantOrderService
      const multiTenantCustomerService = req.scope.resolve("multiTenantCustomerService") as MultiTenantCustomerService

      // Get tenant context
      const tenantId = req.tenant_id
      const tenantData = req.tenant_data
      const isSuperAdmin = req.is_super_admin

      console.log(`Dashboard request for tenant: ${tenantId}, Super Admin: ${isSuperAdmin}`)

      // Parallel data fetching for better performance
      const [
        productAnalytics,
        orderAnalytics,
        customerAnalytics,
        recentOrders
      ] = await Promise.all([
        // Product analytics
        (async () => {
          try {
            const productCount = await multiTenantProductService.count()
            const publishedProducts = await multiTenantProductService.count({ status: 'published' })
            const draftProducts = await multiTenantProductService.count({ status: 'draft' })

            return {
              total: productCount,
              published: publishedProducts,
              draft: draftProducts,
              publishedPercentage: productCount > 0 ? Math.round((publishedProducts / productCount) * 100) : 0
            }
          } catch (error) {
            console.error("Error getting product analytics:", error)
            return { total: 0, published: 0, draft: 0, publishedPercentage: 0 }
          }
        })(),

        // Order analytics
        (async () => {
          try {
            return await multiTenantOrderService.getAnalytics()
          } catch (error) {
            console.error("Error getting order analytics:", error)
            return {
              totalOrders: 0,
              totalRevenue: 0,
              averageOrderValue: 0,
              statusCounts: {},
              orders: []
            }
          }
        })(),

        // Customer analytics
        (async () => {
          try {
            return await multiTenantCustomerService.getAnalytics()
          } catch (error) {
            console.error("Error getting customer analytics:", error)
            return {
              totalCustomers: 0,
              activeCustomers: 0,
              newCustomersThisMonth: 0,
              customerRetentionRate: 0,
              recentCustomers: []
            }
          }
        })(),

        // Recent orders for quick view
        (async () => {
          try {
            return await multiTenantOrderService.getRecentOrders(5)
          } catch (error) {
            console.error("Error getting recent orders:", error)
            return []
          }
        })()
      ])

      // Calculate some derived metrics
      const conversionRate = customerAnalytics.totalCustomers > 0
        ? Math.round((customerAnalytics.activeCustomers / customerAnalytics.totalCustomers) * 100)
        : 0

      const averageProductsPerOrder = orderAnalytics.totalOrders > 0
        ? Math.round(productAnalytics.total / orderAnalytics.totalOrders)
        : 0

      // Create dashboard response
      const dashboard = {
        tenant: {
          id: tenantId,
          name: tenantData?.name || 'Unknown Tenant',
          subdomain: tenantData?.subdomain || 'unknown',
          currency: tenantData?.default_currency || 'USD',
          status: tenantData?.status || 'active'
        },
        user: {
          isSuperAdmin,
          role: req.tenant_role || 'owner'
        },
        overview: {
          totalProducts: productAnalytics.total,
          totalOrders: orderAnalytics.totalOrders,
          totalCustomers: customerAnalytics.totalCustomers,
          totalRevenue: orderAnalytics.totalRevenue,
          averageOrderValue: orderAnalytics.averageOrderValue,
          conversionRate,
          customerRetentionRate: Math.round(customerAnalytics.customerRetentionRate)
        },
        products: {
          total: productAnalytics.total,
          published: productAnalytics.published,
          draft: productAnalytics.draft,
          publishedPercentage: productAnalytics.publishedPercentage
        },
        orders: {
          total: orderAnalytics.totalOrders,
          totalRevenue: orderAnalytics.totalRevenue,
          averageValue: orderAnalytics.averageOrderValue,
          statusBreakdown: orderAnalytics.statusCounts,
          recent: recentOrders.map(order => ({
            id: order.id,
            display_id: order.display_id,
            email: order.email,
            total: order.total,
            status: order.status,
            created_at: order.created_at
          }))
        },
        customers: {
          total: customerAnalytics.totalCustomers,
          active: customerAnalytics.activeCustomers,
          newThisMonth: customerAnalytics.newCustomersThisMonth,
          retentionRate: Math.round(customerAnalytics.customerRetentionRate),
          recent: customerAnalytics.recentCustomers.map(customer => ({
            id: customer.id,
            email: customer.email,
            first_name: customer.first_name,
            last_name: customer.last_name,
            created_at: customer.created_at
          }))
        },
        insights: {
          topMetrics: [
            {
              name: "Revenue Growth",
              value: orderAnalytics.totalRevenue,
              change: "+0%", // Would need historical data
              trend: "stable"
            },
            {
              name: "Customer Conversion",
              value: `${conversionRate}%`,
              change: "+0%",
              trend: "stable"
            },
            {
              name: "Product Catalog",
              value: `${productAnalytics.publishedPercentage}% Published`,
              change: "+0%",
              trend: "stable"
            }
          ],
          quickActions: [
            { name: "Add Product", url: "/admin/products/new" },
            { name: "View Orders", url: "/admin/orders" },
            { name: "Customer List", url: "/admin/customers" },
            { name: "Store Settings", url: "/admin/settings" }
          ]
        },
        meta: {
          generatedAt: new Date().toISOString(),
          dataIsolation: "✅ Tenant-Scoped",
          multiTenantVersion: "1.0.0"
        }
      }

      return res.json({
        dashboard,
        success: true
      })

    } catch (error) {
      console.error("Error generating dashboard:", error)
      return res.status(500).json({
        error: "Failed to generate dashboard",
        message: error.message,
        tenant_id: req.tenant_id,
        is_super_admin: req.is_super_admin
      })
    }
  }
]