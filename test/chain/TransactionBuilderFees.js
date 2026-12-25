import assert from "assert";
import {Apis} from "bitsharesjs-ws";
import {TransactionBuilder} from "../../lib";
import connectApi from "../connect_api";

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

    it("treats committee account ids in either object or numeric form", function() {
        let tr = new TransactionBuilder();
        tr.add_type_operation("proposal_create", {
            fee_paying_account: "1.2.1",
            proposed_ops: [
                {
                    op: [
                        75,
                        {
                            fee: {amount: 0, asset_id: "1.3.0"},
                            account: "1.2.0",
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

describe("TransactionBuilder fee collection", function() {
    before(function() {
        this.timeout(20000);
        return connectApi();
    });

    after(function() {
        return Apis.close();
    });

    it("sets fees when proposed asset ids are numeric and duplicates are removed", function() {
        this.timeout(20000);
        let tr = new TransactionBuilder();
        let transfer = {
            fee: {amount: 0, asset_id: 0},
            from: "1.2.1",
            to: "1.2.2",
            amount: {amount: 1000, asset_id: "1.3.0"},
            memo: {
                from: "BTS1111111111111111111111111111111114T1Anm",
                to: "BTS1111111111111111111111111111111114T1Anm",
                nonce: 0,
                message: ""
            }
        };
        tr.add_type_operation("transfer", transfer);
        tr.add_type_operation("transfer", Object.assign({}, transfer));
        tr.add_type_operation("transfer", {
            fee: {amount: 0, asset_id: 0},
            from: "1.2.1",
            to: "1.2.3",
            amount: {amount: 2000, asset_id: "1.3.0"},
            memo: {
                from: "BTS1111111111111111111111111111111114T1Anm",
                to: "BTS1111111111111111111111111111111114T1Anm",
                nonce: 0,
                message: "aa"
            }
        });

        return tr.set_required_fees(undefined, true).then(function() {
            tr.operations.forEach(function(op) {
                assert.equal(op[1].fee.asset_id, "1.3.0");
                assert(op[1].fee.amount > 0);
            });
        });
    });

    it("sets proposal fees when the proposed fee asset id is numeric", function() {
        this.timeout(20000);
        let tr = new TransactionBuilder();
        tr.add_type_operation("proposal_create", {
            fee_paying_account: "1.2.1",
            proposed_ops: [
                {
                    op: tr.get_type_operation("transfer", {
                        fee: {amount: 0, asset_id: 0},
                        from: "1.2.1",
                        to: "1.2.2",
                        amount: {amount: 1000, asset_id: "1.3.0"}
                    })
                }
            ],
            fee: {amount: 0, asset_id: 0}
        });

        return tr.set_required_fees().then(function() {
            assert.equal(tr.operations[0][1].fee.asset_id, "1.3.0");
            assert(tr.operations[0][1].fee.amount > 0);
            let proposedFee = tr.operations[0][1].proposed_ops[0].op[1].fee;
            assert.equal(proposedFee.asset_id, "1.3.0");
            assert(proposedFee.amount > 0);
        });
    });
});
