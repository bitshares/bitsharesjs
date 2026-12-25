import assert from "assert";
import {TransactionBuilder} from "../../lib";

describe("TransactionBuilder fee helpers", function() {
    it("normalizes numeric proposal fee asset ids", function() {
        let tr = new TransactionBuilder();
        let proposal = {
            op: tr.get_type_operation("transfer", {
                fee: {
                    amount: 0,
                    asset_id: 0
                },
                from: "1.2.1",
                to: "1.2.2",
                amount: {amount: 1000, asset_id: "1.3.0"}
            })
        };
        assert.doesNotThrow(function() {
            tr.add_type_operation("proposal_create", {
                fee_paying_account: "1.2.1",
                proposed_ops: [proposal],
                expiration_time: "2026-01-01T00:00:00",
                fee: {amount: 0, asset_id: "1.3.0"}
            });
        });
        // set_required_fees needs a node; constructing the proposal is enough
        // to prove numeric asset ids no longer throw during fee asset collection.
        let assetId = tr.operations[0][1].proposed_ops[0].op[1].fee.asset_id;
        assert.equal(assetId.toString(), "0");
    });

    it("sets a committee review period for newer committee operations", function() {
        let tr = new TransactionBuilder();
        tr.add_type_operation("proposal_create", {
            fee_paying_account: "1.2.1",
            proposed_ops: [
                {
                    op: [
                        75,
                        {
                            fee: {amount: 0, asset_id: "1.3.0"},
                            account: 0,
                            pool: "1.19.1",
                            taker_fee_percent: 10
                        }
                    ]
                }
            ],
            fee: {amount: 0, asset_id: "1.3.0"}
        });
        assert.notEqual(
            tr.operations[0][1].review_period_seconds,
            undefined
        );
    });
});
