import assert from "assert";
import {ops, types, ChainTypes, SerializerValidation} from "../../lib";

function roundTrip(serializer, object) {
    let serialized = serializer.fromObject(object);
    let hex = serializer.toHex(serialized);
    let fromHex = serializer.fromHex(hex);
    let buffer = serializer.toBuffer(serialized);
    let fromBuffer = serializer.fromBuffer(buffer);
    let objectFromHex = serializer.toObject(fromHex);
    let objectFromBuffer = serializer.toObject(fromBuffer);
    assert.deepEqual(objectFromHex, objectFromBuffer);
    return {hex, object: objectFromHex, serialized};
}

const fee = {amount: 0, asset_id: "1.3.0"};
const core = {amount: 1000, asset_id: "1.3.0"};
const usd = {amount: 10, asset_id: "1.3.121"};

describe("core 7.1 protocol serializers", function() {
    it("exposes Core 7.1 object types and flags", function() {
        assert.equal(ChainTypes.object_type.custom_authority, 17);
        assert.equal(ChainTypes.object_type.custom_active_authorities, 17);
        assert.equal(
            Object.keys(ChainTypes.object_type)[17],
            "custom_active_authorities"
        );
        assert.equal(ChainTypes.object_type.credit_deal, 22);
        assert.equal(ChainTypes.impl_object_type.credit_deal_summary, 18);
        assert.equal(ChainTypes.operations.limit_order_update, 77);
        assert.equal(
            ChainTypes.asset_issuer_permission_flags.disable_collateral_bidding,
            0x8000
        );
        assert.equal(ChainTypes.restriction_function_type.func_variant_assert, 12);
        assert.equal(
            ChainTypes.credit_deal_auto_repayment_type.allow_partial_repayment,
            2
        );
        assert.equal(ChainTypes.black_swan_response_type.no_settlement, 1);
        assert.equal(
            types.protocol_id_type("custom_authority").toObject(3),
            "1.17.3"
        );
    });

    it("round-trips fill_order with fill_price and is_maker", function() {
        let op = {
            fee,
            order_id: "1.7.10",
            account_id: "1.2.15",
            pays: core,
            receives: usd,
            fill_price: {base: core, quote: usd},
            is_maker: true
        };
        let result = roundTrip(ops.fill_order, op);
        assert.equal(result.object.is_maker, true);
        assert.equal(result.object.fill_price.base.amount, "1000");
    });

    it("round-trips htlc virtual operations and hash160", function() {
        let hash160 = "11".repeat(20);
        let created = {
            fee,
            from: "1.2.1",
            to: "1.2.2",
            amount: core,
            preimage_hash: [3, hash160],
            preimage_size: 4,
            claim_period_seconds: 3600,
            extensions: {
                memo: {
                    from: "BTS1111111111111111111111111111111114T1Anm",
                    to: "BTS1111111111111111111111111111111114T1Anm",
                    nonce: 1,
                    message: "aa"
                }
            }
        };
        let createdResult = roundTrip(ops.htlc_create, created);
        assert.equal(createdResult.object.preimage_hash[0], 3);
        assert.equal(createdResult.object.extensions.memo.nonce, "1");

        let redeemed = {
            fee,
            htlc_id: "1.16.1",
            from: "1.2.1",
            to: "1.2.2",
            redeemer: "1.2.2",
            amount: core,
            htlc_preimage_hash: [3, hash160],
            htlc_preimage_size: 4,
            preimage: "aabbccdd"
        };
        roundTrip(ops.htlc_redeemed, redeemed);

        let refund = {
            fee,
            htlc_id: "1.16.1",
            to: "1.2.1",
            original_htlc_recipient: "1.2.2",
            htlc_amount: core,
            htlc_preimage_hash: [2, "22".repeat(32)],
            htlc_preimage_size: 4
        };
        roundTrip(ops.htlc_refund, refund);
    });

    it("does not serialize extensions on virtual asset_settle_cancel", function() {
        let op = {
            fee,
            settlement: "1.4.1",
            account: "1.2.1",
            amount: usd
        };
        let result = roundTrip(ops.asset_settle_cancel, op);
        assert.equal(result.object.extensions, undefined);
        let withLegacyExtensions = Object.assign({}, op, {extensions: []});
        assert.equal(
            ops.asset_settle_cancel.toHex(
                ops.asset_settle_cancel.fromObject(withLegacyExtensions)
            ),
            result.hex
        );
    });

    it("serializes fba_distribute implementation object ids", function() {
        let op = {
            fee,
            account_id: "1.2.5",
            fba_id: "2.16.7",
            amount: 50
        };
        let result = roundTrip(ops.fba_distribute, op);
        assert.equal(result.object.fba_id, "2.16.7");
    });

    it("round-trips account create/update special authority extensions", function() {
        let options = {
            memo_key: "BTS1111111111111111111111111111111114T1Anm",
            voting_account: "1.2.5",
            num_witness: 0,
            num_committee: 0,
            votes: [],
            extensions: []
        };
        let authority = {
            weight_threshold: 1,
            account_auths: [],
            key_auths: [["BTS1111111111111111111111111111111114T1Anm", 1]],
            address_auths: []
        };
        let create = {
            fee,
            registrar: "1.2.1",
            referrer: "1.2.1",
            referrer_percent: 0,
            name: "special-auth",
            owner: authority,
            active: authority,
            options,
            extensions: {
                owner_special_authority: [
                    1,
                    {asset: "1.3.0", num_top_holders: 3}
                ],
                buyback_options: {
                    asset_to_buy: "1.3.1",
                    asset_to_buy_issuer: "1.2.1",
                    markets: ["1.3.0"]
                }
            }
        };
        let created = roundTrip(ops.account_create, create);
        assert.equal(
            created.object.extensions.owner_special_authority[1].num_top_holders,
            3
        );

        let update = {
            fee,
            account: "1.2.9",
            owner: null,
            active: null,
            new_options: null,
            extensions: {
                active_special_authority: [0, {}]
            }
        };
        // optional fields omitted rather than null for fromObject
        update.owner = undefined;
        update.active = undefined;
        update.new_options = undefined;
        let updated = roundTrip(ops.account_update, update);
        assert.equal(updated.object.extensions.active_special_authority[0], 0);
    });

    it("round-trips asset_update and publish_feed extensions", function() {
        let options = {
            max_supply: "100000",
            market_fee_percent: 0,
            max_market_fee: "0",
            issuer_permissions: 79,
            flags: 0,
            core_exchange_rate: {
                base: {amount: 1, asset_id: "1.3.0"},
                quote: {amount: 1, asset_id: "1.3.1"}
            },
            whitelist_authorities: [],
            blacklist_authorities: [],
            whitelist_markets: [],
            blacklist_markets: [],
            description: "",
            extensions: {}
        };
        let update = {
            fee,
            issuer: "1.2.1",
            asset_to_update: "1.3.5",
            new_issuer: undefined,
            new_options: options,
            extensions: {
                new_precision: 4,
                skip_core_exchange_rate: true
            }
        };
        let updated = roundTrip(ops.asset_update, update);
        assert.equal(updated.object.extensions.new_precision, 4);
        assert.equal(updated.object.extensions.skip_core_exchange_rate, true);

        let feed = {
            fee,
            publisher: "1.2.1",
            asset_id: "1.3.5",
            feed: {
                settlement_price: {
                    base: {amount: 1, asset_id: "1.3.0"},
                    quote: {amount: 1, asset_id: "1.3.5"}
                },
                maintenance_collateral_ratio: 1750,
                maximum_short_squeeze_ratio: 1100,
                core_exchange_rate: {
                    base: {amount: 1, asset_id: "1.3.0"},
                    quote: {amount: 1, asset_id: "1.3.5"}
                }
            },
            extensions: {initial_collateral_ratio: 2000}
        };
        let published = roundTrip(ops.asset_publish_feed, feed);
        assert.equal(published.object.extensions.initial_collateral_ratio, 2000);
    });

    it("round-trips chain_parameters extensions", function() {
        let params = ops.chain_parameters.toObject(
            ops.chain_parameters.fromObject(
                ops.chain_parameters.toObject(undefined, {use_default: true})
            )
        );
        params.extensions = {
            updatable_htlc_options: {
                max_timeout_secs: 3600,
                max_preimage_size: 1024
            },
            custom_authority_options: {
                max_custom_authority_lifetime_seconds: 100,
                max_custom_authorities_per_account: 10,
                max_custom_authorities_per_account_op: 5,
                max_custom_authority_restrictions: 20
            },
            market_fee_network_percent: 1000,
            maker_fee_discount_percent: 500
        };
        let result = roundTrip(ops.chain_parameters, params);
        assert.equal(result.object.extensions.market_fee_network_percent, 1000);
        assert.equal(
            result.object.extensions.updatable_htlc_options.max_preimage_size,
            1024
        );
    });

    it("round-trips nested and variant_assert restrictions", function() {
        let nested = {
            member_index: 0,
            restriction_type: ChainTypes.restriction_function_type.func_logical_or,
            argument: [
                39,
                [
                    {
                        member_index: 1,
                        restriction_type: 0,
                        argument: [2, 5],
                        extensions: []
                    }
                ]
            ],
            extensions: []
        };
        let nestedResult = roundTrip(ops.restriction, nested);
        assert.equal(nestedResult.object.argument[0], 39);
        assert.equal(nestedResult.object.argument[1][0].argument[1], "5");

        let variantAssert = {
            member_index: 0,
            restriction_type:
                ChainTypes.restriction_function_type.func_variant_assert,
            argument: [
                41,
                [
                    "1",
                    [
                        {
                            member_index: 0,
                            restriction_type: 0,
                            argument: [1, true],
                            extensions: []
                        }
                    ]
                ]
            ],
            extensions: []
        };
        let va = roundTrip(ops.restriction, variantAssert);
        assert.equal(va.object.argument[0], 41);
        assert.equal(va.object.argument[1][0], "1");
    });

    it("round-trips custom authority operations with 1.17 ids", function() {
        let auth = {
            weight_threshold: 1,
            account_auths: [],
            key_auths: [["BTS1111111111111111111111111111111114T1Anm", 1]],
            address_auths: []
        };
        let create = {
            fee,
            account: "1.2.1",
            enabled: true,
            valid_from: "2024-01-01T00:00:00",
            valid_to: "2025-01-01T00:00:00",
            operation_type: 0,
            auth,
            restrictions: [],
            extensions: []
        };
        roundTrip(ops.custom_authority_create, create);

        let update = {
            fee,
            account: "1.2.1",
            authority_to_update: "1.17.4",
            new_enabled: true,
            new_valid_from: undefined,
            new_valid_to: undefined,
            new_auth: undefined,
            restrictions_to_remove: [],
            restrictions_to_add: [],
            extensions: []
        };
        let updated = roundTrip(ops.custom_authority_update, update);
        assert.equal(updated.object.authority_to_update, "1.17.4");
    });

    it("round-trips credit_offer_accept auto_repay extension", function() {
        let op = {
            fee,
            borrower: "1.2.8",
            offer_id: "1.21.1",
            borrow_amount: core,
            collateral: usd,
            max_fee_rate: 100,
            min_duration_seconds: 60,
            extensions: {auto_repay: 2}
        };
        let result = roundTrip(ops.credit_offer_accept, op);
        assert.equal(result.object.extensions.auto_repay, 2);
    });

    it("round-trips remaining Core 7 operations", function() {
        let samples = {
            ticket_create: {
                fee,
                account: "1.2.1",
                target_type: 1,
                amount: core,
                extensions: []
            },
            ticket_update: {
                fee,
                ticket: "1.18.1",
                account: "1.2.1",
                target_type: 2,
                amount_for_new_target: core,
                extensions: []
            },
            liquidity_pool_create: {
                fee,
                account: "1.2.1",
                asset_a: "1.3.0",
                asset_b: "1.3.121",
                share_asset: "1.3.200",
                taker_fee_percent: 10,
                withdrawal_fee_percent: 5,
                extensions: []
            },
            liquidity_pool_update: {
                fee,
                account: "1.2.1",
                pool: "1.19.1",
                taker_fee_percent: 20,
                withdrawal_fee_percent: undefined,
                extensions: []
            },
            liquidity_pool_deposit: {
                fee,
                account: "1.2.1",
                pool: "1.19.1",
                amount_a: core,
                amount_b: usd,
                extensions: []
            },
            liquidity_pool_withdraw: {
                fee,
                account: "1.2.1",
                pool: "1.19.1",
                share_amount: {amount: 5, asset_id: "1.3.200"},
                extensions: []
            },
            liquidity_pool_exchange: {
                fee,
                account: "1.2.1",
                pool: "1.19.1",
                amount_to_sell: core,
                min_to_receive: usd,
                extensions: []
            },
            liquidity_pool_delete: {
                fee,
                account: "1.2.1",
                pool: "1.19.1",
                extensions: []
            },
            samet_fund_create: {
                fee,
                owner_account: "1.2.1",
                asset_type: "1.3.0",
                balance: 1000,
                fee_rate: 10,
                extensions: []
            },
            samet_fund_update: {
                fee,
                owner_account: "1.2.1",
                fund_id: "1.20.1",
                delta_amount: core,
                new_fee_rate: 11,
                extensions: []
            },
            samet_fund_borrow: {
                fee,
                borrower: "1.2.2",
                fund_id: "1.20.1",
                borrow_amount: core,
                extensions: []
            },
            samet_fund_repay: {
                fee,
                account: "1.2.2",
                fund_id: "1.20.1",
                repay_amount: core,
                fund_fee: core,
                extensions: []
            },
            samet_fund_delete: {
                fee,
                owner_account: "1.2.1",
                fund_id: "1.20.1",
                extensions: []
            },
            credit_offer_create: {
                fee,
                owner_account: "1.2.1",
                asset_type: "1.3.0",
                balance: 1000,
                fee_rate: 10,
                max_duration_seconds: 3600,
                min_deal_amount: 10,
                enabled: true,
                auto_disable_time: "2026-01-01T00:00:00",
                acceptable_collateral: [
                    [
                        "1.3.121",
                        {
                            base: usd,
                            quote: core
                        }
                    ]
                ],
                acceptable_borrowers: [["1.2.2", 100]],
                extensions: []
            },
            credit_offer_update: {
                fee,
                owner_account: "1.2.1",
                offer_id: "1.21.1",
                delta_amount: undefined,
                fee_rate: 12,
                max_duration_seconds: undefined,
                min_deal_amount: undefined,
                enabled: false,
                auto_disable_time: undefined,
                acceptable_collateral: undefined,
                acceptable_borrowers: undefined,
                extensions: []
            },
            credit_offer_delete: {
                fee,
                owner_account: "1.2.1",
                offer_id: "1.21.1",
                extensions: []
            },
            credit_deal_repay: {
                fee,
                account: "1.2.2",
                deal_id: "1.22.1",
                repay_amount: core,
                credit_fee: core,
                extensions: []
            },
            credit_deal_update: {
                fee,
                account: "1.2.2",
                deal_id: "1.22.1",
                auto_repay: 1,
                extensions: []
            },
            credit_deal_expired: {
                fee,
                deal_id: "1.22.1",
                offer_id: "1.21.1",
                offer_owner: "1.2.1",
                borrower: "1.2.2",
                unpaid_amount: core,
                collateral: usd,
                fee_rate: 10
            },
            limit_order_update: {
                fee,
                seller: "1.2.1",
                order: "1.7.1",
                new_price: {base: core, quote: usd},
                delta_amount_to_sell: undefined,
                new_expiration: undefined,
                on_fill: [
                    [
                        0,
                        {
                            fee_asset_id: "1.3.0",
                            spread_percent: 100,
                            size_percent: 10000,
                            expiration_seconds: 3600,
                            repeat: false,
                            extensions: []
                        }
                    ]
                ],
                extensions: []
            },
            limit_order_create: {
                fee,
                seller: "1.2.1",
                amount_to_sell: core,
                min_to_receive: usd,
                expiration: "2026-01-01T00:00:00",
                fill_or_kill: false,
                extensions: {
                    on_fill: [
                        [
                            0,
                            {
                                fee_asset_id: "1.3.0",
                                spread_percent: 50,
                                size_percent: 5000,
                                expiration_seconds: 60,
                                repeat: true,
                                extensions: []
                            }
                        ]
                    ]
                }
            }
        };

        Object.keys(samples).forEach(name => {
            roundTrip(ops[name], samples[name]);
        });
    });

    it("round-trips processed transactions with new operation results", function() {
        let trx = {
            ref_block_num: 1,
            ref_block_prefix: 2,
            expiration: "2026-01-01T00:00:00",
            operations: [
                [
                    0,
                    {
                        fee,
                        from: "1.2.1",
                        to: "1.2.2",
                        amount: core,
                        memo: undefined,
                        extensions: []
                    }
                ]
            ],
            extensions: [],
            signatures: [],
            operation_results: [
                [3, {new_objects: ["1.19.1"], updated_objects: [], removed_objects: []}],
                [
                    4,
                    {
                        paid: [core],
                        received: [usd],
                        fees: [core]
                    }
                ],
                [
                    5,
                    {
                        new_objects: ["1.22.1"],
                        fees: [core]
                    }
                ]
            ]
        };
        let result = roundTrip(ops.processed_transaction, trx);
        assert.equal(result.object.operation_results[0][0], 3);
        assert.equal(result.object.operation_results[1][0], 4);
        assert.equal(result.object.operation_results[2][0], 5);
    });
});

describe("serializer bug fixes", function() {
    it("serializes UTF-8 strings by byte length", function() {
        let serialized = types.string.fromObject("你好");
        let hex = ops.transfer.toHex; // keep import used
        assert.equal(serialized.length, 6);
        let Convert = require("../../lib/serializer/src/convert").default;
        assert.equal(Convert(types.string).toHex("你好"), "06e4bda0e5a5bd");
        assert.ok(hex);
    });

    it("accepts vote_id strings in appendByteBuffer", function() {
        let ByteBuffer = require("bytebuffer");
        let fromString = new ByteBuffer(8, ByteBuffer.LITTLE_ENDIAN);
        let fromObject = new ByteBuffer(8, ByteBuffer.LITTLE_ENDIAN);
        types.vote_id.appendByteBuffer(fromString, "1:2");
        types.vote_id.appendByteBuffer(
            fromObject,
            types.vote_id.fromObject("1:2")
        );
        assert.equal(fromString.toHex(0, fromString.offset), fromObject.toHex(0, fromObject.offset));
    });

    it("rejects non-integer numbers for 64-bit values", function() {
        assert.throws(() => {
            SerializerValidation.to_long(12.999999999999998);
        }, /whole number required/);
        assert.equal(SerializerValidation.to_long(13).toString(), "13");
        assert.equal(SerializerValidation.to_long("13").toString(), "13");
        assert.equal(SerializerValidation.to_long(0).toString(), "0");
    });

    it("keeps legacy empty extension arrays serializable", function() {
        let legacy = {
            fee,
            account: "1.2.9",
            extensions: []
        };
        let modern = {
            fee,
            account: "1.2.9"
        };
        assert.equal(
            ops.account_update.toHex(ops.account_update.fromObject(legacy)),
            ops.account_update.toHex(ops.account_update.fromObject(modern))
        );
    });

    it("serializes UTF-8 account names with the Core byte length", function() {
        let authority = {
            weight_threshold: 1,
            account_auths: [],
            key_auths: [["BTS1111111111111111111111111111111114T1Anm", 1]],
            address_auths: []
        };
        let op = {
            fee,
            registrar: "1.2.1",
            referrer: "1.2.1",
            referrer_percent: 0,
            name: "测试账户",
            owner: authority,
            active: authority,
            options: {
                memo_key: "BTS1111111111111111111111111111111114T1Anm",
                voting_account: "1.2.5",
                num_witness: 0,
                num_committee: 0,
                votes: [],
                extensions: []
            },
            extensions: []
        };
        let result = roundTrip(ops.account_create, op);
        assert.equal(result.object.name, "测试账户");
    });
});
