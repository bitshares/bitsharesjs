import assert from "assert";
import {ChainTypes} from "../../lib";

describe("ChainTypes", function() {
    it("matches Core 7.1 protocol object ids", function() {
        assert.equal(ChainTypes.object_type.htlc, 16);
        assert.equal(ChainTypes.object_type.custom_authority, 17);
        assert.equal(ChainTypes.object_type.custom_active_authorities, 17);
        assert.equal(
            Object.keys(ChainTypes.object_type)[17],
            "custom_active_authorities"
        );
        assert.equal(ChainTypes.object_type.ticket, 18);
        assert.equal(ChainTypes.object_type.liquidity_pool, 19);
        assert.equal(ChainTypes.object_type.samet_fund, 20);
        assert.equal(ChainTypes.object_type.credit_offer, 21);
        assert.equal(ChainTypes.object_type.credit_deal, 22);
    });

    it("keeps implementation object ids aligned with Core 7.1", function() {
        assert.equal(ChainTypes.impl_object_type.collateral_bid, 17);
        assert.equal(ChainTypes.impl_object_type.credit_deal_summary, 18);
        assert.equal(ChainTypes.impl_object_type.reserved0, 2);
        assert.equal(ChainTypes.impl_object_type.transaction_history, 7);
        assert.equal(ChainTypes.impl_object_type.account_history, 9);
        assert.equal(Object.keys(ChainTypes.impl_object_type)[2], "index_meta");
        assert.equal(Object.keys(ChainTypes.impl_object_type)[7], "transaction");
        assert.equal(
            Object.keys(ChainTypes.impl_object_type)[9],
            "account_transaction_history"
        );
    });
});
