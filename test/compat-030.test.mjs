/**
 * test/compat-030.test.mjs —— DSH 0.3.0-rc.1 内核兼容性回归门禁。
 *
 * 背景：0.3.0 移除了 `@deepseek-ai/dsh-commands` 的 `./brand` 子路径导出，
 * 直接把 `CommandDefinitionId` 从 `@deepseek-ai/dsh-commands/brand` 导入会在
 * 插件激活时报 ERR_PACKAGE_PATH_NOT_EXPORTED，整个插件被内核跳过。本测试锁死
 * 升级后的依赖声明与主入口导出的运行时 API，防止依赖回退再次静默破坏兼容性。
 *
 * 运行：node --test test/compat-030.test.mjs
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const pluginPackage = require("../package.json");

const EXPECTED_DEPENDENCIES = {
	"@deepseek-ai/dsh-commands": "0.3.0-rc.1",
	"@deepseek-ai/dsh-tools": "0.3.0-rc.1",
	"@deepseek-ai/dsh-api-gateway": "0.3.0-rc.1",
	"@deepseek-ai/dsh-jobs": "0.3.0-rc.1",
	"@deepseek-ai/dsh-llm": "0.3.0-rc.1",
	"@deepseek-ai/schemastery": "3.20.0"
};

test("依赖声明精确匹配 0.3.0-rc.1 内核子包", () => {
	for (const [name, version] of Object.entries(EXPECTED_DEPENDENCIES)) {
		assert.equal(pluginPackage.dependencies[name], version, `${name} 版本必须对齐 0.3.0-rc.1`);
	}
	assert.equal(
		pluginPackage.peerDependencies["@deepseek-ai/dsh"],
		">=0.3.0-rc.1 <0.4.0-0",
		"peer 范围必须显式接纳 0.3.0-rc.1"
	);
});

test("0.3.0-rc.1 子包仍导出插件使用的运行时 API", async () => {
	const tools = await import("@deepseek-ai/dsh-tools");
	assert.equal(typeof tools.defineTool, "function");
	assert.equal(typeof tools.validateJsonSchemaValue, "function");
	assert.equal(typeof tools.ToolArgsError, "function");

	const llm = await import("@deepseek-ai/dsh-llm");
	assert.equal(typeof llm.createUserMessage, "function");

	// 0.3.0 只保留主入口导出，插件依赖的正是这一条。
	const commands = await import("@deepseek-ai/dsh-commands");
	assert.equal(typeof commands.CommandDefinitionId, "function");
});
