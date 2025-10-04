import { MedusaContainer, LoaderOptions } from "@medusajs/framework/types"
import { MultiTenantProductService } from "../services/multi-tenant-product.service"
import { MultiTenantOrderService } from "../services/multi-tenant-order.service"
import { MultiTenantCustomerService } from "../services/multi-tenant-customer.service"

/**
 * Loader to register multi-tenant services with the Medusa container
 * This ensures our tenant-aware services are available throughout the application
 */
export default async function multiTenantServicesLoader(
  container: MedusaContainer,
  options: LoaderOptions
): Promise<void> {
  // Register multi-tenant services
  container.register({
    multiTenantProductService: MultiTenantProductService,
    multiTenantOrderService: MultiTenantOrderService,
    multiTenantCustomerService: MultiTenantCustomerService
  })

  console.log("✅ Multi-tenant services registered successfully")
}