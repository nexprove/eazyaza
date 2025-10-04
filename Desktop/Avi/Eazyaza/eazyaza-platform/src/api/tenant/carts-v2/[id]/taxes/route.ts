"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.POST = void 0;
const core_flows_1 = require("@medusajs/core-flows");
const helpers_1 = require("../../helpers");

const POST = async (req, res) => {
    const tenantId = req.headers['x-tenant-id'] as string;

    if (!tenantId) {
        return res.status(400).json({
            error: 'Bad Request',
            message: 'Tenant ID is required in x-tenant-id header'
        });
    }

    await (0, core_flows_1.updateTaxLinesWorkflow)(req.scope).run({
        input: {
            cart_id: req.params.id,
            force_tax_calculation: true,
        },
        context: {
            tenant_id: tenantId
        }
    });

    const cart = await (0, helpers_1.refetchCart)(req.params.id, req.scope, req.queryConfig.fields);
    res.status(200).json({ cart });
};

exports.POST = POST;
//# sourceMappingURL=route.js.map