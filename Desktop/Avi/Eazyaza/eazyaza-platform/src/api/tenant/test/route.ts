import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

/**
 * Test page for non-conflicting tenant API endpoints
 * GET /tenant/test
 */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Multi-Tenant API Testing (FIXED ROUTES)</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }
        .container { max-width: 1200px; margin: 0 auto; background: white; padding: 20px; border-radius: 8px; }
        .test-section { margin: 20px 0; padding: 15px; border: 1px solid #ddd; border-radius: 5px; }
        .endpoint { background: #e8f5e8; padding: 10px; border-radius: 4px; margin: 10px 0; font-weight: bold; }
        button { background: #28a745; color: white; padding: 8px 15px; border: none; border-radius: 4px; cursor: pointer; margin: 5px; }
        button:hover { background: #1e7e34; }
        .result { background: #f8f9fa; padding: 10px; border-radius: 4px; margin-top: 10px; white-space: pre-wrap; font-family: monospace; max-height: 400px; overflow-y: auto; }
        .success { border-left: 4px solid #28a745; }
        .error { border-left: 4px solid #dc3545; }
        .info { background: #d1ecf1; padding: 15px; border-radius: 5px; margin: 10px 0; }
        .tenant-info { background: #d4edda; padding: 10px; border-radius: 4px; margin: 10px 0; }
        .warning { background: #fff3cd; padding: 15px; border-radius: 5px; margin: 10px 0; border-left: 4px solid #ffc107; }
    </style>
</head>
<body>
    <div class="container">
        <h1>🚀 Multi-Tenant API Testing (FIXED ROUTES)</h1>

        <div class="warning">
            <strong>🔧 NEW APPROACH:</strong> Using <code>/tenant/*</code> routes instead of <code>/admin/*</code> to avoid conflicts with Medusa's built-in admin system.
        </div>

        <div class="tenant-info">
            <strong>🏢 Your Tenant Information:</strong>
            <br>• Email: avioflagos@gmail.com
            <br>• Tenant ID: 3d453895-f591-41da-b049-66c0dd0bb292
            <br>• Expected Products: 0 (using mock data - real products will be added in next phase)
        </div>

        <div class="test-section">
            <h3>🔍 Debug & Diagnostics</h3>
            <div class="endpoint">GET /tenant/debug</div>
            <button onclick="testEndpoint('/tenant/debug', 'debug-result')">Check System Status</button>
            <div id="debug-result" class="result"></div>
        </div>

        <div class="test-section">
            <h3>📊 Dashboard Analytics</h3>
            <div class="endpoint">GET /tenant/dashboard</div>
            <button onclick="testEndpoint('/tenant/dashboard', 'dashboard-result')">Test Dashboard</button>
            <div id="dashboard-result" class="result"></div>
        </div>

        <div class="test-section">
            <h3>🛍️ Products API</h3>
            <div class="endpoint">GET /tenant/products</div>
            <button onclick="testEndpoint('/tenant/products', 'products-result')">List Products</button>
            <button onclick="createProduct()">Create Test Product</button>
            <div id="products-result" class="result"></div>
        </div>

        <div class="test-section">
            <h3>🧪 Tenant Isolation Test</h3>
            <p><strong>Test different tenant IDs:</strong></p>
            <button onclick="testTenant('3d453895-f591-41da-b049-66c0dd0bb292', 'Your Tenant (Default Store)')">Your Tenant (Should show 0 mock products)</button>
            <button onclick="testTenant('a4bf2643-4e91-4307-bf85-b61a06163a5d', 'Different Tenant (Tech World)')">Different Tenant (Should show 0 mock products)</button>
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
                    credentials: 'include'
                });

                if (response.headers.get('content-type')?.includes('application/json')) {
                    const data = await response.json();

                    if (response.ok) {
                        resultDiv.textContent = JSON.stringify(data, null, 2);
                        resultDiv.className = 'result success';
                    } else {
                        resultDiv.textContent = \`Error \${response.status}: \${JSON.stringify(data, null, 2)}\`;
                        resultDiv.className = 'result error';
                    }
                } else {
                    const text = await response.text();
                    resultDiv.textContent = \`Non-JSON Response (Status \${response.status}):\\n\${text.substring(0, 500)}...\`;
                    resultDiv.className = 'result error';
                }
            } catch (error) {
                resultDiv.textContent = \`Network Error: \${error.message}\`;
                resultDiv.className = 'result error';
            }
        }

        async function createProduct() {
            const resultDiv = document.getElementById('products-result');
            resultDiv.textContent = 'Creating product...';
            resultDiv.className = 'result';

            try {
                const response = await fetch('/tenant/products', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-tenant-id': '3d453895-f591-41da-b049-66c0dd0bb292'
                    },
                    credentials: 'include',
                    body: JSON.stringify({
                        title: \`Browser Test Product \${Date.now()}\`,
                        description: 'Created from browser test page'
                    })
                });

                const data = await response.json();

                if (response.ok) {
                    resultDiv.textContent = \`✅ Product Created!\\n\${JSON.stringify(data, null, 2)}\`;
                    resultDiv.className = 'result success';
                } else {
                    resultDiv.textContent = \`Error \${response.status}: \${JSON.stringify(data, null, 2)}\`;
                    resultDiv.className = 'result error';
                }
            } catch (error) {
                resultDiv.textContent = \`Error: \${error.message}\`;
                resultDiv.className = 'result error';
            }
        }

        async function testTenant(tenantId, name) {
            const resultDiv = document.getElementById('isolation-result');
            resultDiv.textContent = \`Testing \${name}...\`;
            resultDiv.className = 'result';

            try {
                const response = await fetch('/tenant/products', {
                    headers: {
                        'Content-Type': 'application/json',
                        'x-tenant-id': tenantId
                    },
                    credentials: 'include'
                });

                const data = await response.json();

                if (response.ok) {
                    const productCount = data.products?.length || 0;
                    resultDiv.textContent = \`✅ \${name}: \${productCount} products\\n\${JSON.stringify(data, null, 2)}\`;
                    resultDiv.className = 'result success';
                } else {
                    resultDiv.textContent = \`Error for \${name}: \${JSON.stringify(data, null, 2)}\`;
                    resultDiv.className = 'result error';
                }
            } catch (error) {
                resultDiv.textContent = \`Error for \${name}: \${error.message}\`;
                resultDiv.className = 'result error';
            }
        }

        // Auto-run debug on page load
        window.onload = function() {
            testEndpoint('/tenant/debug', 'debug-result');
        };
    </script>
</body>
</html>
  `

  res.setHeader('Content-Type', 'text/html')
  return res.send(html)
}