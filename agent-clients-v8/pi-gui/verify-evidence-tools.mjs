import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { linkSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import analysisTools from "./analysis-tools.ts";

const extensions = new Map();
analysisTools({ registerTool(tool) { extensions.set(tool.name, tool); } });
const check = extensions.get("check_json_artifact");
const receipts = extensions.get("read_source_receipts");
assert.ok(check && receipts);

const temporaryRoot = realpathSync(tmpdir());
const scratch = mkdtempSync(join(temporaryRoot, "pi-evidence-tools-"));
try {
	const cwd = join(scratch, "workspace");
	mkdirSync(cwd);
	const input = '[{"item":"River","amount":3}]\n';
	writeFileSync(join(cwd, "valid.json"), input);
	writeFileSync(join(cwd, "wrapped.json"), '{"data":[{"item":"River","amount":3}]}');
	const brief = "Deliver valid.json as an array. Each row has item and amount.\nDeliver wrapped.json as an array of item and amount.\n";
	writeFileSync(join(cwd, "brief.md"), brief);
	writeFileSync(join(cwd, "invalid-utf8.json"), Buffer.from([0x7b, 0xff, 0x7d]));
	const outside = join(scratch, "outside.json");
	writeFileSync(outside, '{"sample":true}');
	linkSync(outside, join(cwd, "linked.json"));
	const checks = [
		{ shape: { kind: "array", length: 1 } },
		{ each: true, shape: { kind: "object", exactKeys: ["item", "amount"] } },
		{ at: [0, "amount"], shape: { kind: "integer" } },
	];
	const inspect = async (path, rules = checks, contractSource) => (await check.execute("fixture", { path, checks: rules, contractSource },
		undefined, undefined, { cwd })).details;
	const valid = await inspect("valid.json");
	assert.equal(valid.valid, true);
	assert.equal(valid.sha256, createHash("sha256").update(input).digest("hex"));
	assert.equal((await inspect("wrapped.json")).valid, false);
	assert.equal((await inspect("invalid-utf8.json")).errors[0].issue, "The file is not valid UTF-8 JSON.");
	assert.equal((await inspect("valid.json", [{ at: ["0"], shape: { kind: "object" } }])).valid, false);
	await assert.rejects(inspect("../outside.json"), /within the current workspace/);
	await assert.rejects(inspect("linked.json"), /regular workspace JSON file/);
	const cited = { path: "brief.md", firstLine: 1, lineCount: 1 };
	const grounded = await inspect("valid.json", checks, cited);
	assert.equal(grounded.valid, true);
	assert.deepEqual(grounded.contractSource, {
		path: "brief.md", sha256: createHash("sha256").update(brief).digest("hex"), lines: [1, 1],
	});
	assert.equal((await inspect("wrapped.json", [{ shape: { kind: "object", requiredKeys: ["data"] } }])).valid, true);
	const unmentioned = await inspect("wrapped.json", [{ shape: { kind: "object", requiredKeys: ["data"] } }],
		{ ...cited, firstLine: 2 });
	assert.equal(unmentioned.valid, false);
	assert.match(unmentioned.errors[0].issue, /specified keys: data/);
	assert.match((await inspect("wrapped.json", checks, cited)).errors[0].issue, /do not name this artifact/);
	await assert.rejects(inspect("valid.json", checks, { ...cited, path: "../outside.json" }), /within the current workspace/);
	await assert.rejects(inspect("valid.json", checks, { ...cited, path: "valid.json" }), /supplied brief/);
	await assert.rejects(inspect("valid.json", checks, { ...cited, firstLine: 4 }), /exceed the file/);

	const url = "https://example.invalid/river";
	const tool = "mcp__research__fetch";
	const message = (body) => ({ type: "message", message: body });
	const user = message({ role: "user" });
	const call = (id) => message({ role: "assistant", content: [{ type: "toolCall", id, name: tool, arguments: { url } }] });
	const result = (id, row) => message({ role: "toolResult", isError: false, toolCallId: id, toolName: tool,
		content: [{ type: "text", text: JSON.stringify(row) }] });
	const success = { kind: "fetch", capture_id: "a".repeat(32), request_url: url, accessed_utc: "2026-01-01T09:00:00Z",
		http_status: 200, local_path: "live/river.html", bytes: 17, sha256: "b".repeat(64) };
	const failure = { ...success, capture_id: "c".repeat(32), http_status: 403, error: "HTTP Error 403: Forbidden" };
	const get = async (branch, selectedUrl) => (await receipts.execute("fixture", { url: selectedUrl }, undefined, undefined,
		{ sessionManager: { getBranch: () => branch } })).details;
	const replay = [user, call("ok"), result("ok", success), { type: "compaction" }, call("failure"), result("failure", failure)];
	const proof = await get(replay, url);
	assert.equal(proof.omitted, 0);
	assert.deepEqual(proof.records.map((item) => item.http_status), [403, 200]);
	assert.equal(proof.records[1].sha256, success.sha256);
	assert.equal(proof.records[0].error, failure.error);
	assert.equal(Object.hasOwn(proof.records[0], "local_path"), false);
	assert.equal((await get([...replay, user])).records.length, 0);
	assert.equal((await get([user, result("ok", success), call("ok")])).records.length, 0);
	assert.equal((await get([user, call("ok"), result("ok", { ...success, local_path: "../out.html" })])).records.length, 0);
	console.log("Evidence tools verified. Workspace hashes and shape errors match. Same-turn receipts survive compaction.");
} finally {
	assert.equal(dirname(realpathSync(scratch)), temporaryRoot);
	rmSync(scratch, { recursive: true });
}
