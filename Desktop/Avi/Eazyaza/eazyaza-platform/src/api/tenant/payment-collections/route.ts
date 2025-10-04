"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.POST = void 0;
const core_flows_1 = require("@medusajs/core-flows");
const utils_1 = require("@medusajs/framework/utils");
const utils_2 = require("@medusajs/utils");

const POST = async (req, res) => {
    const tenantId = req.headers['x-tenant-id'] as string;

    if (!tenantId) {
        return res.status(400).json({
            error: 'Bad Request',
            message: 'Tenant ID is required in x-tenant-id header'
        });
    }

    const remoteQuery = req.scope.resolve(utils_1.ContainerRegistrationKeys.REMOTE_QUERY);
    const { cart_id } = req.body;

    // We can potentially refactor the workflow to behave more like an upsert and return an existing collection if there is one.
    const [cartCollectionRelation] = await remoteQuery((0, utils_1.remoteQueryObjectFromString)({
        entryPoint: "cart_payment_collection",
        variables: { filters: { cart_id } },
        fields: req.queryConfig.fields.map((f) => `payment_collection.${f}`),
    }));

    let paymentCollection = cartCollectionRelation?.payment_collection;

    if (!paymentCollection) {
        const we = req.scope.resolve(utils_2.Modules.WORKFLOW_ENGINE);
        await we.run(core_flows_1.createPaymentCollectionForCartWorkflowId, {
            input: {
                ...req.body,
                metadata: {
                    ...req.body.metadata,
                    tenant_id: tenantId
                }
            },
            context: {
                tenant_id: tenantId
            },
            transactionId: "create-payment-collection-for-cart-" + cart_id,
        });

        const [cartCollectionRelation] = await remoteQuery((0, utils_1.remoteQueryObjectFromString)({
            entryPoint: "cart_payment_collection",
            variables: { filters: { cart_id } },
            fields: req.queryConfig.fields.map((f) => `payment_collection.${f}`),
        }));

        paymentCollection = cartCollectionRelation?.payment_collection;
    }

    res.status(200).json({ payment_collection: paymentCollection });
};

const GET = async (req, res) => {
    const tenantId = req.headers['x-tenant-id'] as string;

    if (!tenantId) {
        return res.status(400).json({
            error: 'Bad Request',
            message: 'Tenant ID is required in x-tenant-id header'
        });
    }

    const remoteQuery = req.scope.resolve(utils_1.ContainerRegistrationKeys.REMOTE_QUERY);
    const { cart_id } = req.query;

    if (!cart_id) {
        return res.status(400).json({
            error: 'Bad Request',
            message: 'cart_id query parameter is required'
        });
    }

    const [cartCollectionRelation] = await remoteQuery((0, utils_1.remoteQueryObjectFromString)({
        entryPoint: "cart_payment_collection",
        variables: { filters: { cart_id } },
        fields: req.queryConfig.fields.map((f) => `payment_collection.${f}`),
    }));

    const paymentCollection = cartCollectionRelation?.payment_collection;

    if (!paymentCollection) {
        return res.status(404).json({
            error: 'Not Found',
            message: 'Payment collection not found for this cart'
        });
    }

    res.status(200).json({ payment_collection: paymentCollection });
};

exports.POST = POST;
exports.GET = GET;
//# sourceMappingURL=route.js.map