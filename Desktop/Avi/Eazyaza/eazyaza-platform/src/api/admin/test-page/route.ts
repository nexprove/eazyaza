import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

/**
 * Browser testing page for multi-tenant APIs
 * Access at: http://localhost:9000/admin/test-page
 */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Multi-Tenant API Testing</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; background: white; padding: 20px; border-radius: 8px; }
        .test-section { margin: 20px 0; padding: 15px; border: 1px solid #ddd; border-radius: 5px; }
        .endpoint { background: #f8f9fa; padding: 10px; border-radius: 4px; margin: 10px 0; }
        button { background: #007bff; color: white; padding: 8px 15px; border: none; border-radius: 4px; cursor: pointer; margin: 5px; }
        button:hover { background: #0056b3; }
        .result { background: #f8f9fa; padding: 10px; border-radius: 4px; margin-top: 10px; white-space: pre-wrap; font-family: monospace; max-height: 400px; overflow-y: auto; }
        .success { border-left: 4px solid #28a745; }
        .error { border-left: 4px solid #dc3545; }
        .info { background: #e7f3ff; padding: 15px; border-radius: 5px; margin: 10px 0; }
        .tenant-info { background: #d4edda; padding: 10px; border-radius: 4px; margin: 10px 0; }
    </style>
</head>
<body>
    <div class="container">
        <h1>🚀 Multi-Tenant API Testing</h1>

        <div class="info">
            <strong>✅ You're logged in!</strong> This page uses your browser session automatically.
            <br>No need for manual cookie handling!
        </div>

        <div class="tenant-info">
            <strong>🏢 Your Tenant Information:</strong>
            <br>• Email: avioflagos@gmail.com
            <br>• Tenant ID: 3d453895-f591-41da-b049-66c0dd0bb292
            <br>• Tenant: Default Store
            <br>• Role: Owner
        </div>

        <div class="test-section">
            <h3>📊 Dashboard Analytics</h3>
            <div class="endpoint">GET /admin/tenant-dashboard (FIXED)</div>
            <button onclick="testEndpoint('/admin/tenant-dashboard', 'dashboard-result')">Test Dashboard</button>
            <div id="dashboard-result" class="result"></div>
        </div>

        <div class="test-section">
            <h3>🛍️ Products API</h3>
            <div class="endpoint">GET /admin/products</div>
            <button onclick="testEndpoint('/admin/products', 'products-result')">List Products</button>
            <button onclick="createTestProduct()">Create Test Product (FIXED)</button>
            <div id="products-result" class="result"></div>
        </div>

        <div class="test-section">
            <h3>📦 Orders API</h3>
            <div class="endpoint">GET /admin/orders</div>
            <button onclick="testEndpoint('/admin/orders', 'orders-result')">List Orders</button>
            <div id="orders-result" class="result"></div>
        </div>

        <div class="test-section">
            <h3>📈 Order Analytics</h3>
            <div class="endpoint">GET /admin/orders/analytics (FIXED)</div>
            <button onclick="testEndpoint('/admin/orders/analytics', 'analytics-result')">Get Analytics</button>
            <div id="analytics-result" class="result"></div>
        </div>

        <div class="test-section">
            <h3>🧪 Tenant Isolation Test</h3>
            <p>Test with different tenant IDs to verify data isolation:</p>
            <button onclick="testWithTenant('3d453895-f591-41da-b049-66c0dd0bb292', 'Default Store')">Test Tenant A (Your Tenant)</button>
            <button onclick="testWithTenant('a4bf2643-4e91-4307-bf85-b61a06163a5d', 'Tech World')">Test Tenant B</button>
            <div id="isolation-result" class="result"></div>
        </div>
    </div>

    <script>
        async function testEndpoint(endpoint, resultId) {
            const resultDiv = document.getElementById(resultId);
            resultDiv.textContent = 'Loading...';
            resultDiv.className = 'result';

            try {
                const response = await fetch(endpoint, {
                    headers: {
                        'Content-Type': 'application/json',
                        'x-tenant-id': '3d453895-f591-41da-b049-66c0dd0bb292'
                    },
                    credentials: 'include' // Include cookies
                });

                const data = await response.json();

                if (response.ok) {
                    resultDiv.textContent = JSON.stringify(data, null, 2);
                    resultDiv.className = 'result success';
                } else {
                    resultDiv.textContent = \`Error \${response.status}: \${JSON.stringify(data, null, 2)}\`;
                    resultDiv.className = 'result error';
                }
            } catch (error) {
                resultDiv.textContent = \`Network Error: \${error.message}\`;
                resultDiv.className = 'result error';
            }
        }

        async function createTestProduct() {
            const resultDiv = document.getElementById('products-result');
            resultDiv.textContent = 'Creating test product...';
            resultDiv.className = 'result';

            try {
                const response = await fetch('/admin/test-product', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-tenant-id': '3d453895-f591-41da-b049-66c0dd0bb292'
                    },
                    credentials: 'include',
                    body: JSON.stringify({
                        title: \`Test Product \${new Date().getTime()}\`,
                        description: 'A test product created from browser testing'
                    })
                });

                const data = await response.json();

                if (response.ok) {
                    resultDiv.textContent = \`✅ Product Created Successfully!\\n\${JSON.stringify(data, null, 2)}\`;
                    resultDiv.className = 'result success';
                } else {
                    resultDiv.textContent = \`Error \${response.status}: \${JSON.stringify(data, null, 2)}\`;
                    resultDiv.className = 'result error';
                }
            } catch (error) {
                resultDiv.textContent = \`Network Error: \${error.message}\`;
                resultDiv.className = 'result error';
            }
        }

        async function testWithTenant(tenantId, tenantName) {
            const resultDiv = document.getElementById('isolation-result');
            resultDiv.textContent = \`Testing with \${tenantName} (ID: \${tenantId})...\`;
            resultDiv.className = 'result';

            try {
                const response = await fetch('/admin/products', {
                    headers: {
                        'Content-Type': 'application/json',
                        'x-tenant-id': tenantId
                    },
                    credentials: 'include'
                });

                const data = await response.json();

                if (response.ok) {
                    resultDiv.textContent = \`✅ \${tenantName} Products (showing \${data.products?.length || 0} products):\\n\${JSON.stringify(data, null, 2)}\`;
                    resultDiv.className = 'result success';
                } else {
                    resultDiv.textContent = \`Error \${response.status} for \${tenantName}: \${JSON.stringify(data, null, 2)}\`;
                    resultDiv.className = 'result error';
                }
            } catch (error) {
                resultDiv.textContent = \`Network Error for \${tenantName}: \${error.message}\`;
                resultDiv.className = 'result error';
            }
        }

        // Auto-test dashboard on page load
        window.onload = function() {
            testEndpoint('/admin/tenant-dashboard', 'dashboard-result');
        };
    </script>
</body>
</html>
  `

  res.setHeader('Content-Type', 'text/html')
  return res.send(html)
}