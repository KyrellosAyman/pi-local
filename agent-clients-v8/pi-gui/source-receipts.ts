import type { ExtensionAPI, SessionEntry } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

const maxReceipts = 20;
const maxOutputBytes = 10 * 1024;
const sourceUrl = Type.String({ minLength: 1, maxLength: 2048 });

function readCapture(text: string) {
	if (Buffer.byteLength(text) > 8192) return;
	let row;
	try {
		row = JSON.parse(text);
	} catch {
		return;
	}
	const timePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
	if (row?.kind !== "fetch" || typeof row.capture_id !== "string" || !/^[a-f0-9]{32}$/.test(row.capture_id) ||
		typeof row.request_url !== "string" || row.request_url.length > 2048 ||
		typeof row.accessed_utc !== "string" || !timePattern.test(row.accessed_utc) || !Number.isFinite(Date.parse(row.accessed_utc))) return;
	try {
		const url = new URL(row.request_url);
		if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return;
	} catch {
		return;
	}
	const { capture_id, request_url, accessed_utc } = row;
	const http_status = row.http_status ?? null;
	if (http_status !== null && (!Number.isInteger(http_status) || http_status < 100 || http_status > 599)) return;
	const receipt = { capture_id, request_url, accessed_utc, http_status };
	if (typeof row.error === "string" && row.error.length > 0 && row.error.length <= 512) {
		return { ...receipt, error: row.error };
	}
	if (http_status === null || http_status < 200 || http_status >= 300 || typeof row.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(row.sha256) ||
		!Number.isSafeInteger(row.bytes) || row.bytes < 0 || typeof row.local_path !== "string" ||
		row.local_path.length > 300 || !/^[\w./-]+$/.test(row.local_path) ||
		row.local_path.split("/").some((part) => !part || part === "." || part === "..")) return;
	return { ...receipt, sha256: row.sha256, bytes: row.bytes, local_path: row.local_path };
}

export function currentSourceReceipts(branch: SessionEntry[], url?: string) {
	const lastUser = branch.findLastIndex((entry) => entry.type === "message" && entry.message.role === "user");
	const records = [];
	if (lastUser < 0) return { records, omitted: 0 };
	const calls = new Map<string, { tool: string; url: string; index: number } | null>();
	for (let index = lastUser + 1; index < branch.length; index++) {
		const entry = branch[index];
		if (entry.type !== "message" || entry.message.role !== "assistant") continue;
		for (const call of entry.message.content) {
			if (call.type === "toolCall" && call.name.startsWith("mcp__") && typeof call.arguments.url === "string") {
				calls.set(call.id, calls.has(call.id) ? null : { tool: call.name, url: call.arguments.url, index });
			}
		}
	}
	const seen = new Set<string>();
	let room = maxOutputBytes;
	let omitted = 0;
	for (let index = branch.length - 1; index > lastUser; index--) {
		const entry = branch[index];
		if (entry.type !== "message" || entry.message.role !== "toolResult" || entry.message.isError) continue;
		const { toolName, toolCallId, content } = entry.message;
		const call = calls.get(toolCallId);
		if (!call || call.index >= index || call.tool !== toolName || (url !== undefined && call.url !== url)) continue;
		const [body] = content;
		if (content.length !== 1 || body.type !== "text") continue;
		const capture = readCapture(body.text);
		if (!capture || capture.request_url !== call.url || seen.has(capture.capture_id)) continue;
		seen.add(capture.capture_id);
		const record = { tool: toolName, call_id: toolCallId, ...capture };
		const size = Buffer.byteLength(JSON.stringify(record)) + 1;
		if (records.length >= maxReceipts || size > room) {
			omitted++;
			continue;
		}
		room -= size;
		records.push(record);
	}
	return { records, omitted };
}

export function registerSourceReceipts(pi: ExtensionAPI) {
	pi.registerTool({
		name: "read_source_receipts",
		label: "Read saved source receipts",
		description: "Recover exact timestamp, status, response file path, hash or error from direct live-source fetches in this request. Use after a context checkpoint or when building the evidence manifest. Does not repeat a request or search another chat. Optionally filter by the exact fetched URL.",
		parameters: Type.Object({ url: Type.Optional(sourceUrl) }),
		async execute(_id, { url }, _signal, _onUpdate, context) {
			const result = currentSourceReceipts(context.sessionManager.getBranch(), url);
			return { content: [{ type: "text", text: JSON.stringify(result) }], details: result };
		},
	});
}
