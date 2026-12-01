import { createHash } from "node:crypto";
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, realpathSync } from "node:fs";
import { basename, isAbsolute, relative, resolve, sep } from "node:path";
import { Type } from "typebox";

const supportedFileBytes = 4 * 1024 * 1024;
const errorLimit = 12;
const keys = Type.Array(Type.String({ minLength: 1, maxLength: 120 }), { maxItems: 40, uniqueItems: true });
const shape = Type.Union([
	Type.Object({ kind: Type.Literal("object"), exactKeys: Type.Optional(keys), requiredKeys: Type.Optional(keys) }),
	Type.Object({ kind: Type.Literal("array"), length: Type.Optional(Type.Integer({ minimum: 0 })) }),
	Type.Object({ kind: Type.Union(["string", "number", "integer", "boolean", "null"].map((kind) => Type.Literal(kind))) }),
]);
const rule = Type.Object({
	at: Type.Optional(Type.Array(Type.Union([Type.String(), Type.Integer({ minimum: 0 })]), { maxItems: 16,
		description: "A JSON path as property names and zero-based array indices. Omit for the document root." })),
	each: Type.Optional(Type.Boolean({ description: "Check every member of the array at this path." })),
	shape,
});
const contractSource = Type.Object({
	path: Type.String({ minLength: 1, description: "The supplied UTF-8 brief that specifies the deliverable." }),
	firstLine: Type.Integer({ minimum: 1, description: "First line of the contract text, one-based." }),
	lineCount: Type.Integer({ minimum: 1, maximum: 64, description: "Number of lines containing the named deliverable and keys." }),
});

function within(root, path) {
	const suffix = relative(root, path);
	return suffix !== "" && !isAbsolute(suffix) && suffix !== ".." && !suffix.startsWith(".." + sep);
}

function readWorkspaceArtifact(workspace, requested, label = "JSON file") {
	const root = realpathSync(workspace);
	const candidate = resolve(root, requested);
	if (!within(root, candidate)) throw new Error("Choose a " + label + " within the current workspace.");
	const path = realpathSync(candidate);
	if (!within(root, path)) throw new Error("Choose a " + label + " within the current workspace.");
	const stat = lstatSync(candidate, { bigint: true });
	if (!stat.isFile() || stat.nlink !== 1n || stat.size > BigInt(supportedFileBytes)) {
		throw new Error("Choose a regular workspace " + label + " no larger than 4 MiB.");
	}
	const revision = (item) => [item.dev, item.ino, item.size, item.nlink, item.mtimeNs, item.ctimeNs].join(":");
	const observed = revision(stat);
	const handle = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
	try {
		if (revision(fstatSync(handle, { bigint: true })) !== observed) {
			throw new Error("The workspace JSON file changed before validation.");
		}
		const data = Buffer.alloc(Number(stat.size));
		for (let offset = 0; offset < data.length;) {
			const count = readSync(handle, data, offset, data.length - offset, offset);
			if (!count) throw new Error("The workspace JSON file changed during validation.");
			offset += count;
		}
		if (revision(fstatSync(handle, { bigint: true })) !== observed ||
			revision(lstatSync(candidate, { bigint: true })) !== observed || realpathSync(candidate) !== path) {
			throw new Error("The workspace JSON file changed during validation.");
		}
		return { path: relative(root, path), data };
	} finally {
		closeSync(handle);
	}
}

function jsonKind(value) {
	if (value === null) return "null";
	if (Array.isArray(value)) return "array";
	if (typeof value === "number" && !Number.isFinite(value)) return "non-finite number";
	return typeof value;
}

function issues(value, expectation) {
	const actual = jsonKind(value);
	if (expectation.kind === "integer") return Number.isInteger(value) ? [] : ["expected an integer"];
	if (actual !== expectation.kind) return [`expected ${expectation.kind}, found ${actual}`];
	if (expectation.kind === "array" && expectation.length !== undefined && value.length !== expectation.length) {
		return [`expected ${expectation.length} entries, found ${value.length}`];
	}
	if (expectation.kind !== "object") return [];
	const messages = [];
	const required = new Set([...(expectation.exactKeys ?? []), ...(expectation.requiredKeys ?? [])]);
	const missing = [...required].filter((name) => !Object.hasOwn(value, name));
	if (missing.length) messages.push(`missing keys: ${missing.join(", ")}`);
	if (expectation.exactKeys) {
		const allowed = new Set(expectation.exactKeys);
		const extra = Object.keys(value).filter((name) => !allowed.has(name));
		if (extra.length) messages.push(`unexpected keys: ${extra.slice(0, 12).join(", ")}`);
	}
	return messages;
}

function includesName(text, name) {
	const escaped = name.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&");
	return new RegExp("(^|[^\\p{L}\\p{N}_-])" + escaped + "($|[^\\p{L}\\p{N}_-])", "u").test(text);
}

function readContractSource(workspace, artifactPath, request, checks) {
	const { path, data } = readWorkspaceArtifact(workspace, request.path, "contract source file");
	if (path.toLowerCase() === artifactPath.toLowerCase()) {
		throw new Error("Use the supplied brief as the contract source.");
	}
	const lines = new TextDecoder("utf-8", { fatal: true }).decode(data).split(/\r?\n/);
	const end = request.firstLine + request.lineCount - 1;
	if (end > lines.length) throw new Error("The specified contract lines exceed the file.");
	const excerpt = lines.slice(request.firstLine - 1, end).join("\n");
	const names = new Set(checks.flatMap(({ at = [], shape: expected }) =>
		[...at.filter((part) => typeof part === "string"), ...(expected.exactKeys ?? []), ...(expected.requiredKeys ?? [])]));
	return {
		receipt: { path, sha256: createHash("sha256").update(data).digest("hex"), lines: [request.firstLine, end] },
		namesArtifact: includesName(excerpt, basename(artifactPath)),
		unmentioned: [...names].filter((name) => !includesName(excerpt, name)),
	};
}

export function checkJsonArtifact(workspace, requested, checks, contract) {
	const { path, data } = readWorkspaceArtifact(workspace, requested);
	const result = { path, sha256: createHash("sha256").update(data).digest("hex"),
		valid: false, checks: checks.length, errorCount: 0, errors: [] };
	const add = (at, issue) => {
		result.errorCount += 1;
		if (result.errors.length < errorLimit) result.errors.push({ at, issue });
	};
	if (contract) {
		const evidence = readContractSource(workspace, path, contract, checks);
		result.contractSource = evidence.receipt;
		if (!evidence.namesArtifact) add([], "The cited contract lines do not name this artifact.");
		if (evidence.unmentioned.length) add([], "The cited contract lines do not name " + evidence.unmentioned.length +
			" specified keys: " + evidence.unmentioned.slice(0, errorLimit).join(", "));
	}
	let document;
	try {
		document = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(data));
	} catch {
		add([], "The file is not valid UTF-8 JSON.");
		return result;
	}
	for (const check of checks) {
		const { at = [], each, shape: expected } = check;
		let value = document;
		for (const key of at) {
			value = value !== null && typeof value === "object" && Array.isArray(value) === (typeof key === "number") &&
				Object.hasOwn(value, key) ? value[key] : undefined;
		}
		if (value === undefined) {
			add(at, "path is absent");
		} else if (each && !Array.isArray(value)) {
			add(at, `expected an array before checking its members, found ${jsonKind(value)}`);
		} else if (each) {
			for (const [position, item] of value.entries()) {
				for (const message of issues(item, expected)) add([...at, position], message);
			}
		} else {
			for (const message of issues(value, expected)) add(at, message);
		}
	}
	result.valid = result.errorCount === 0;
	return result;
}

export function registerArtifactContract(pi) {
	pi.registerTool({
		name: "check_json_artifact",
		label: "Check JSON deliverable",
		description: "Validate the structure of a saved workspace JSON deliverable. Derive rules from the original brief. With contractSource, Pi also checks that the cited lines actually name this artifact and the specified keys. Returns hashes and errors. Validate source claims and facts separately.",
		parameters: Type.Object({
			path: Type.String({ minLength: 1, description: "A path to the saved JSON file within the workspace." }),
			checks: Type.Array(rule, { minItems: 1, maxItems: 32 }),
			contractSource: Type.Optional(contractSource),
		}),
		async execute(_id, { path, checks, contractSource }, _signal, _onUpdate, context) {
			const result = checkJsonArtifact(context.cwd, path, checks, contractSource);
			return { content: [{ type: "text", text: JSON.stringify(result) }], details: result };
		},
	});
}
