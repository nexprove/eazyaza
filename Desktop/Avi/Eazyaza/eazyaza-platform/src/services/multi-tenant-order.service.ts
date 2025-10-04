import {
  FindConfig,
  OrderTypes,
  MedusaContainer
} from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"

/**
 * Extended Order Service with tenant isolation
 * Ensures orders are properly scoped to tenants
 */
export class MultiTenantOrderService {
  private container: MedusaContainer
  private orderModuleService: any

  constructor(container: MedusaContainer) {
    this.container = container
    this.orderModuleService = container.resolve("orderModuleService")
  }

  /**
   * Get tenant context from the request scope
   */
  private getTenantContext() {
    try {
      const tenantId = this.container.resolve("tenantId", { allowUnregistered: true })
      const isSuperAdmin = this.container.resolve("isSuperAdmin", { allowUnregistered: true })

      return {
        tenantId: tenantId || null,
        isSuperAdmin: isSuperAdmin || false
      }
    } catch {
      return { tenantId: null, isSuperAdmin: false }
    }
  }

  /**
   * Add tenant filtering to query filters
   */
  private addTenantFilter(selector: any = {}) {
    const { tenantId, isSuperAdmin } = this.getTenantContext()

    // Super admin sees all orders unless impersonating
    if (isSuperAdmin && !tenantId) {
      return selector
    }

    // Filter by tenant
    if (tenantId) {
      return {
        ...selector,
        tenant_id: tenantId
      }
    }

    // No tenant access
    return {
      ...selector,
      tenant_id: "no-tenant-access"
    }
  }

  /**
   * List orders with automatic tenant filtering
   */
  async list(
    selector: OrderTypes.FilterableOrderProps = {},
    config: FindConfig<OrderTypes.OrderDTO> = {}
  ): Promise<OrderTypes.OrderDTO[]> {
    const tenantFilteredSelector = this.addTenantFilter(selector)
    return await this.orderModuleService.list(tenantFilteredSelector, config)
  }

  /**
   * List and count orders with tenant filtering
   */
  async listAndCount(
    selector: OrderTypes.FilterableOrderProps = {},
    config: FindConfig<OrderTypes.OrderDTO> = {}
  ): Promise<[OrderTypes.OrderDTO[], number]> {
    const tenantFilteredSelector = this.addTenantFilter(selector)
    return await this.orderModuleService.listAndCount(tenantFilteredSelector, config)
  }

  /**
   * Retrieve an order with tenant access verification
   */
  async retrieve(
    orderId: string,
    config: FindConfig<OrderTypes.OrderDTO> = {}
  ): Promise<OrderTypes.OrderDTO> {
    const order = await this.orderModuleService.retrieve(orderId, config)

    const { tenantId, isSuperAdmin } = this.getTenantContext()

    // Super admin access unless impersonating
    if (isSuperAdmin && !tenantId) {
      return order
    }

    // Verify tenant access
    if (tenantId && order.tenant_id !== tenantId) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Order not found`
      )
    }

    if (!tenantId) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Order not found`
      )
    }

    return order
  }

  /**
   * Update an order with tenant verification
   */
  async update(
    orderId: string,
    data: OrderTypes.UpdateOrderDTO
  ): Promise<OrderTypes.OrderDTO> {
    // Verify access first
    await this.retrieve(orderId)

    return await this.orderModuleService.update(orderId, data)
  }

  /**
   * Cancel an order with tenant verification
   */
  async cancel(orderId: string): Promise<OrderTypes.OrderDTO> {
    // Verify access first
    await this.retrieve(orderId)

    return await this.orderModuleService.cancel(orderId)
  }

  /**
   * Complete an order with tenant verification
   */
  async complete(orderId: string): Promise<OrderTypes.OrderDTO> {
    // Verify access first
    await this.retrieve(orderId)

    return await this.orderModuleService.complete(orderId)
  }

  /**
   * Get order analytics for tenant
   */
  async getAnalytics(dateRange?: { start: Date; end: Date }) {
    const { tenantId, isSuperAdmin } = this.getTenantContext()

    if (!tenantId && !isSuperAdmin) {
      throw new MedusaError(
        MedusaError.Types.UNAUTHORIZED,
        "Tenant context required"
      )
    }

    const selector: any = {}

    if (tenantId) {
      selector.tenant_id = tenantId
    }

    if (dateRange) {
      selector.created_at = {
        $gte: dateRange.start,
        $lte: dateRange.end
      }
    }

    const [orders, count] = await this.listAndCount(selector)

    // Fix type issue with total calculation
    const totalRevenue = orders.reduce((sum, order) => {
      const orderTotal = typeof order.total === 'number' ? order.total : Number(order.total || 0)
      return sum + orderTotal
    }, 0)

    const averageOrderValue = count > 0 ? totalRevenue / count : 0

    const statusCounts = orders.reduce((acc, order) => {
      acc[order.status] = (acc[order.status] || 0) + 1
      return acc
    }, {} as Record<string, number>)

    return {
      totalOrders: count,
      totalRevenue,
      averageOrderValue,
      statusCounts,
      orders: orders.slice(0, 10) // Return latest 10 orders
    }
  }

  /**
   * Count orders for tenant
   */
  async count(selector: OrderTypes.FilterableOrderProps = {}): Promise<number> {
    const tenantFilteredSelector = this.addTenantFilter(selector)
    return await this.orderModuleService.count ?
      await this.orderModuleService.count(tenantFilteredSelector) :
      (await this.listAndCount(tenantFilteredSelector))[1]
  }

  /**
   * Get orders by customer with tenant filtering
   */
  async listByCustomer(
    customerId: string,
    config: FindConfig<OrderTypes.OrderDTO> = {}
  ): Promise<OrderTypes.OrderDTO[]> {
    return await this.list(
      { customer_id: customerId },
      config
    )
  }

  /**
   * Get recent orders for tenant dashboard
   */
  async getRecentOrders(limit: number = 10): Promise<OrderTypes.OrderDTO[]> {
    return await this.list(
      {},
      {
        order: { created_at: "DESC" },
        take: limit
      }
    )
  }
}