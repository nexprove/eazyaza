import {
  FindConfig,
  CustomerTypes,
  MedusaContainer
} from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"

/**
 * Extended Customer Service with tenant isolation
 * Manages customers within tenant boundaries
 */
export class MultiTenantCustomerService {
  private container: MedusaContainer
  private customerModuleService: any

  constructor(container: MedusaContainer) {
    this.container = container
    this.customerModuleService = container.resolve("customerModuleService")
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

    // Super admin sees all customers unless impersonating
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
   * List customers with automatic tenant filtering
   */
  async list(
    selector: CustomerTypes.FilterableCustomerProps = {},
    config: FindConfig<CustomerTypes.CustomerDTO> = {}
  ): Promise<CustomerTypes.CustomerDTO[]> {
    const tenantFilteredSelector = this.addTenantFilter(selector)
    return await this.customerModuleService.list(tenantFilteredSelector, config)
  }

  /**
   * List and count customers with tenant filtering
   */
  async listAndCount(
    selector: CustomerTypes.FilterableCustomerProps = {},
    config: FindConfig<CustomerTypes.CustomerDTO> = {}
  ): Promise<[CustomerTypes.CustomerDTO[], number]> {
    const tenantFilteredSelector = this.addTenantFilter(selector)
    return await this.customerModuleService.listAndCount(tenantFilteredSelector, config)
  }

  /**
   * Retrieve a customer with tenant access verification
   */
  async retrieve(
    customerId: string,
    config: FindConfig<CustomerTypes.CustomerDTO> = {}
  ): Promise<CustomerTypes.CustomerDTO> {
    const customer = await this.customerModuleService.retrieve(customerId, config)

    const { tenantId, isSuperAdmin } = this.getTenantContext()

    // Super admin access unless impersonating
    if (isSuperAdmin && !tenantId) {
      return customer
    }

    // Verify tenant access
    if (tenantId && customer.tenant_id !== tenantId) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Customer not found`
      )
    }

    if (!tenantId) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Customer not found`
      )
    }

    return customer
  }

  /**
   * Create a customer with automatic tenant assignment
   */
  async create(
    data: CustomerTypes.CreateCustomerDTO
  ): Promise<CustomerTypes.CustomerDTO> {
    const { tenantId } = this.getTenantContext()

    if (!tenantId) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Tenant context required to create customers"
      )
    }

    // Auto-assign tenant_id
    const dataWithTenant = {
      ...data,
      tenant_id: tenantId
    }

    return await this.customerModuleService.create(dataWithTenant)
  }

  /**
   * Update a customer with tenant verification
   */
  async update(
    customerId: string,
    data: CustomerTypes.UpdateCustomerDTO
  ): Promise<CustomerTypes.CustomerDTO> {
    // Verify access first
    await this.retrieve(customerId)

    return await this.customerModuleService.update(customerId, data)
  }

  /**
   * Delete a customer with tenant verification
   */
  async delete(customerId: string): Promise<void> {
    // Verify access first
    await this.retrieve(customerId)

    return await this.customerModuleService.delete(customerId)
  }

  /**
   * Get customer by email within tenant
   */
  async retrieveByEmail(
    email: string,
    config: FindConfig<CustomerTypes.CustomerDTO> = {}
  ): Promise<CustomerTypes.CustomerDTO | null> {
    const customers = await this.list({ email }, config)
    return customers.length > 0 ? customers[0] : null
  }

  /**
   * Get customer analytics for tenant
   */
  async getAnalytics() {
    const { tenantId, isSuperAdmin } = this.getTenantContext()

    if (!tenantId && !isSuperAdmin) {
      throw new MedusaError(
        MedusaError.Types.UNAUTHORIZED,
        "Tenant context required"
      )
    }

    const [customers, totalCount] = await this.listAndCount({})

    // Get customers with orders
    const multiTenantOrderService = this.container.resolve("multiTenantOrderService") as any
    const customersWithOrders: CustomerTypes.CustomerDTO[] = []

    for (const customer of customers) {
      const orderCount = await multiTenantOrderService.count({ customer_id: customer.id })
      if (orderCount > 0) {
        customersWithOrders.push(customer)
      }
    }

    // Calculate registration trends (simplified)
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

    const [recentCustomers] = await this.listAndCount({
      created_at: {
        $gte: thirtyDaysAgo.toISOString()
      }
    } as any)

    return {
      totalCustomers: totalCount,
      activeCustomers: customersWithOrders.length,
      newCustomersThisMonth: recentCustomers.length,
      customerRetentionRate: totalCount > 0 ? (customersWithOrders.length / totalCount) * 100 : 0,
      recentCustomers: customers.slice(0, 10) // Latest 10
    }
  }

  /**
   * Count customers for tenant
   */
  async count(selector: CustomerTypes.FilterableCustomerProps = {}): Promise<number> {
    const tenantFilteredSelector = this.addTenantFilter(selector)
    return await this.customerModuleService.count ?
      await this.customerModuleService.count(tenantFilteredSelector) :
      (await this.listAndCount(tenantFilteredSelector))[1]
  }

  /**
   * Check if email exists in tenant
   */
  async emailExists(email: string): Promise<boolean> {
    const customer = await this.retrieveByEmail(email)
    return !!customer
  }

  /**
   * Get customers without orders (potential leads)
   */
  async getProspects(
    config: FindConfig<CustomerTypes.CustomerDTO> = {}
  ): Promise<CustomerTypes.CustomerDTO[]> {
    // This would require a more complex query to exclude customers with orders
    // For now, return all customers - could be enhanced with raw SQL query
    return await this.list({}, { ...config, take: 50 })
  }
}