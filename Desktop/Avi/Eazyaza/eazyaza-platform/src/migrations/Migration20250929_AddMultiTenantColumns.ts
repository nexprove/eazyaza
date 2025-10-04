import { Migration } from '@mikro-orm/migrations';

export class Migration20250929_AddMultiTenantColumns extends Migration {

  async up(): Promise<void> {
    // Add tenant_id columns to core e-commerce entities
    // Using UUID type to match our existing tenants table

    // Core Product Entities
    this.addSql(`
      ALTER TABLE product
      ADD COLUMN IF NOT EXISTS tenant_id UUID,
      ADD CONSTRAINT fk_product_tenant_id
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
    `);

    this.addSql(`
      ALTER TABLE product_variant
      ADD COLUMN IF NOT EXISTS tenant_id UUID,
      ADD CONSTRAINT fk_product_variant_tenant_id
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
    `);

    this.addSql(`
      ALTER TABLE product_collection
      ADD COLUMN IF NOT EXISTS tenant_id UUID,
      ADD CONSTRAINT fk_product_collection_tenant_id
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
    `);

    this.addSql(`
      ALTER TABLE product_category
      ADD COLUMN IF NOT EXISTS tenant_id UUID,
      ADD CONSTRAINT fk_product_category_tenant_id
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
    `);

    // Core Customer & Order Entities
    this.addSql(`
      ALTER TABLE customer
      ADD COLUMN IF NOT EXISTS tenant_id UUID,
      ADD CONSTRAINT fk_customer_tenant_id
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
    `);

    this.addSql(`
      ALTER TABLE "order"
      ADD COLUMN IF NOT EXISTS tenant_id UUID,
      ADD CONSTRAINT fk_order_tenant_id
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
    `);

    this.addSql(`
      ALTER TABLE cart
      ADD COLUMN IF NOT EXISTS tenant_id UUID,
      ADD CONSTRAINT fk_cart_tenant_id
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
    `);

    // Inventory & Stock Management
    this.addSql(`
      ALTER TABLE inventory_item
      ADD COLUMN IF NOT EXISTS tenant_id UUID,
      ADD CONSTRAINT fk_inventory_item_tenant_id
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
    `);

    this.addSql(`
      ALTER TABLE inventory_level
      ADD COLUMN IF NOT EXISTS tenant_id UUID,
      ADD CONSTRAINT fk_inventory_level_tenant_id
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
    `);

    // Payment & Financial Entities
    this.addSql(`
      ALTER TABLE payment_collection
      ADD COLUMN IF NOT EXISTS tenant_id UUID,
      ADD CONSTRAINT fk_payment_collection_tenant_id
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
    `);

    this.addSql(`
      ALTER TABLE payment
      ADD COLUMN IF NOT EXISTS tenant_id UUID,
      ADD CONSTRAINT fk_payment_tenant_id
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
    `);

    this.addSql(`
      ALTER TABLE refund
      ADD COLUMN IF NOT EXISTS tenant_id UUID,
      ADD CONSTRAINT fk_refund_tenant_id
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
    `);

    // Fulfillment Entities
    this.addSql(`
      ALTER TABLE fulfillment
      ADD COLUMN IF NOT EXISTS tenant_id UUID,
      ADD CONSTRAINT fk_fulfillment_tenant_id
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
    `);

    // Promotion & Pricing
    this.addSql(`
      ALTER TABLE promotion
      ADD COLUMN IF NOT EXISTS tenant_id UUID,
      ADD CONSTRAINT fk_promotion_tenant_id
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
    `);

    this.addSql(`
      ALTER TABLE price_list
      ADD COLUMN IF NOT EXISTS tenant_id UUID,
      ADD CONSTRAINT fk_price_list_tenant_id
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
    `);

    // Sales Channel
    this.addSql(`
      ALTER TABLE sales_channel
      ADD COLUMN IF NOT EXISTS tenant_id UUID,
      ADD CONSTRAINT fk_sales_channel_tenant_id
      FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
    `);

    // Create performance indexes for tenant-based queries
    this.addSql(`
      -- Primary tenant indexes for common queries
      CREATE INDEX IF NOT EXISTS idx_product_tenant_id
      ON product(tenant_id) WHERE deleted_at IS NULL;

      CREATE INDEX IF NOT EXISTS idx_customer_tenant_id
      ON customer(tenant_id) WHERE deleted_at IS NULL;

      CREATE INDEX IF NOT EXISTS idx_order_tenant_id
      ON "order"(tenant_id) WHERE deleted_at IS NULL;

      CREATE INDEX IF NOT EXISTS idx_cart_tenant_id
      ON cart(tenant_id) WHERE deleted_at IS NULL;
    `);

    this.addSql(`
      -- Composite indexes for common tenant queries
      CREATE INDEX IF NOT EXISTS idx_product_tenant_status
      ON product(tenant_id, status) WHERE deleted_at IS NULL;

      CREATE INDEX IF NOT EXISTS idx_order_tenant_created
      ON "order"(tenant_id, created_at DESC) WHERE deleted_at IS NULL;

      CREATE INDEX IF NOT EXISTS idx_cart_tenant_customer
      ON cart(tenant_id, customer_id) WHERE deleted_at IS NULL;

      CREATE INDEX IF NOT EXISTS idx_customer_tenant_email
      ON customer(tenant_id, email) WHERE deleted_at IS NULL;
    `);

    // Update existing unique constraints to include tenant_id for proper isolation
    this.addSql(`
      -- Drop existing unique constraints that need tenant context
      DROP INDEX IF EXISTS "IDX_customer_email_has_account_unique";
      DROP INDEX IF EXISTS "IDX_product_handle_unique";
    `);

    this.addSql(`
      -- Recreate as tenant-scoped unique constraints
      CREATE UNIQUE INDEX "IDX_customer_tenant_email_unique"
      ON customer(tenant_id, email, has_account) WHERE deleted_at IS NULL;

      CREATE UNIQUE INDEX "IDX_product_tenant_handle_unique"
      ON product(tenant_id, handle) WHERE deleted_at IS NULL;
    `);
  }

  async down(): Promise<void> {
    // Drop tenant-specific indexes
    this.addSql(`
      DROP INDEX IF EXISTS idx_product_tenant_id;
      DROP INDEX IF EXISTS idx_customer_tenant_id;
      DROP INDEX IF EXISTS idx_order_tenant_id;
      DROP INDEX IF EXISTS idx_cart_tenant_id;
      DROP INDEX IF EXISTS idx_product_tenant_status;
      DROP INDEX IF EXISTS idx_order_tenant_created;
      DROP INDEX IF EXISTS idx_cart_tenant_customer;
      DROP INDEX IF EXISTS idx_customer_tenant_email;
      DROP INDEX IF EXISTS "IDX_customer_tenant_email_unique";
      DROP INDEX IF EXISTS "IDX_product_tenant_handle_unique";
    `);

    // Restore original unique constraints
    this.addSql(`
      CREATE UNIQUE INDEX "IDX_customer_email_has_account_unique"
      ON customer(email, has_account) WHERE deleted_at IS NULL;

      CREATE UNIQUE INDEX "IDX_product_handle_unique"
      ON product(handle) WHERE deleted_at IS NULL;
    `);

    // Remove tenant_id columns and constraints
    const tables = [
      'product', 'product_variant', 'product_collection', 'product_category',
      'customer', 'order', 'cart', 'inventory_item', 'inventory_level',
      'payment_collection', 'payment', 'refund', 'fulfillment',
      'promotion', 'price_list', 'sales_channel'
    ];

    for (const table of tables) {
      this.addSql(`
        ALTER TABLE ${table === 'order' ? '"order"' : table}
        DROP CONSTRAINT IF EXISTS fk_${table}_tenant_id,
        DROP COLUMN IF EXISTS tenant_id;
      `);
    }
  }
}