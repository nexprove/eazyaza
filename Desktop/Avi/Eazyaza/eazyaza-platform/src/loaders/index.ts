import { MedusaContainer } from "@medusajs/framework/types"
import { MultiTenantProductService } from "../services/multi-tenant-product.service"
import { MultiTenantOrderService } from "../services/multi-tenant-order.service"
import { MultiTenantCustomerService } from "../services/multi-tenant-customer.service"

/**
 * Default loader to register multi-tenant services
 */
export default async function loaderFunction(
  container: MedusaContainer
): Promise<void> {
  // Register services in the container
  container.register({
    multiTenantProductService: MultiTenantProductService,
    multiTenantOrderService: MultiTenantOrderService,
    multiTenantCustomerService: MultiTenantCustomerService
  })

  console.log("✅ Multi-tenant services registered in main loader")
}