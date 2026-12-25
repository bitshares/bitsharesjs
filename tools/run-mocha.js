#!/usr/bin/env node

/**
 * Mocha 9 loads test files with import() on modern Node. Combined with
 * Node's module syntax detection this treats the Babel test sources as
 * native ESM and skips @babel/register. Force CJS detection when the
 * runtime supports the flag so the existing test suite keeps working.
 */
const {spawn} = require("child_process");
const path = require("path");

const mochaBin = path.join(
    path.dirname(require.resolve("mocha/package.json")),
    "bin",
    "mocha"
);

const nodeArgs = [];
if (
    process.allowedNodeEnvironmentFlags &&
    process.allowedNodeEnvironmentFlags.has("--no-experimental-detect-module")
) {
    nodeArgs.push("--no-experimental-detect-module");
}

const mochaArgs = process.argv.slice(2);
if (mochaArgs.indexOf("--require") === -1) {
    mochaArgs.unshift("--require", "@babel/register");
}
if (mochaArgs.indexOf("--recursive") === -1 && mochaArgs.length <= 2) {
    mochaArgs.push("--recursive");
}

const child = spawn(
    process.execPath,
    nodeArgs.concat([mochaBin], mochaArgs),
    {
        stdio: "inherit",
        env: Object.assign({}, process.env, {
            BABEL_ENV: process.env.BABEL_ENV || "test"
        })
    }
);

child.on("error", error => {
    console.error(error);
    process.exit(1);
});

child.on("exit", code => {
    process.exit(code == null ? 1 : code);
});
