import {Apis} from "bitsharesjs-ws";

const DEFAULT_NODES = [
    "wss://api.bts.mobi/ws",
    "wss://eu.nodes.bitshares.ws",
    "wss://node.xbts.io/ws",
    "wss://api.dex.trading/ws"
];

function apiNodes() {
    if (process.env.BITSHARES_WS) {
        return [process.env.BITSHARES_WS];
    }
    return DEFAULT_NODES;
}

function withTimeout(promise, ms, label) {
    return new Promise(function(resolve, reject) {
        let timer = setTimeout(function() {
            reject(new Error("Timed out connecting to " + label));
        }, ms);
        promise.then(
            function(value) {
                clearTimeout(timer);
                resolve(value);
            },
            function(error) {
                clearTimeout(timer);
                reject(error);
            }
        );
    });
}

function closeApi() {
    try {
        return Apis.close();
    } catch (error) {
        return Promise.resolve();
    }
}

export default function connectApi() {
    let nodes = apiNodes();

    function attempt(index) {
        let url = nodes[index];
        return withTimeout(
            Apis.instance(url, true).init_promise,
            10000,
            url
        ).catch(function(error) {
            return closeApi().then(function() {
                if (index + 1 < nodes.length) {
                    return attempt(index + 1);
                }
                throw error;
            });
        });
    }

    return attempt(0);
}
