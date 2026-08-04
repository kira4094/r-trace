#!/usr/bin/env node
/**
 * cc-trace llm-config.cjs (r-trace branch)
 * Shared LLM API config resolver — works for BOTH Claude Code and Reasonix.
 *
 * Resolution order:
 *   1. Reasonix: %APPDATA%/reasonix/config.toml  (default_model + api_key_env)
 *   2. Claude Code: ~/.claude/settings.json       (env.ANTHROPIC_*)
 *   3. Process environment: ANTHROPIC_AUTH_TOKEN / ANTHROPIC_BASE_URL
 *
 * Zero npm dependencies. Never throws — always returns a usable config.
 */

const fs = require("fs");
const path = require("path");
const os = require("os");

const HOME = os.homedir();
const CLAUDE_SETTINGS = path.join(HOME, ".claude", "settings.json");
const REASONIX_TOML = path.join(
  process.env.APPDATA || path.join(HOME, ".reasonix"),
  "reasonix",
  "config.toml"
);

/** Parse Reasonix config.toml → return default provider config
 *  config.toml layout:
 *    default_model = "provider-name/model-id"
 *    [[providers]] name="..." base_url="..." model="..." api_key_env="..."
 *  Returns { baseUrl, model, apiKeyEnv } for the provider named in default_model.
 */
function parseReasonixToml(tomlText) {
  const out = { defaultProvider: "", defaultModel: "" };
  const providers = [];

  const lines = tomlText.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // top-level default_model
    let m = line.match(/^\s*default_model\s*=\s*"([^"]*)"/);
    if (m) {
      const dm = m[1].split("/");
      out.defaultProvider = dm[0];
      out.defaultModel = dm[dm.length - 1];
      continue;
    }
    // [[providers]] array
    if (line.includes("[[providers]]")) {
      const block = {};
      for (let j = i + 1; j < lines.length; j++) {
        const l = lines[j];
        if (l.includes("[[")) break;
        const kv = l.match(/^\s*([\w.-]+)\s*=\s*"([^"]*)"/);
        if (kv) block[kv[1]] = kv[2];
      }
      providers.push(block);
    }
  }

  // Find provider matching default_model's provider name (or first provider)
  const target =
    providers.find((p) => p.name === out.defaultProvider) ||
    providers[0] ||
    {};

  return {
    baseUrl: target.base_url || "https://api.deepseek.com",
    model: out.defaultModel || target.model || "deepseek-v4-flash",
    apiKeyEnv: target.api_key_env || "DEEPSEEK_API_KEY",
  };
}

/** Resolve LLM config; returns { apiUrl, model, apiKey } */
function getApiConfig() {
  // 1. Reasonix config.toml
  try {
    if (fs.existsSync(REASONIX_TOML)) {
      const cfg = parseReasonixToml(fs.readFileSync(REASONIX_TOML, "utf8"));
      const baseUrl = cfg.baseUrl.replace(/\/+$/, "").replace(/\/anthropic\/?$/, "");
      const model = cfg.model.replace(/\[.*?\]/g, "").trim();
      return {
        apiUrl: baseUrl + "/v1/chat/completions",
        model,
        apiKey: process.env[cfg.apiKeyEnv] || process.env.ANTHROPIC_AUTH_TOKEN || "",
      };
    }
  } catch {}

  // 2. Claude Code settings.json
  try {
    const s = JSON.parse(fs.readFileSync(CLAUDE_SETTINGS, "utf8"));
    const env = s?.env || {};
    let baseUrl = (env.ANTHROPIC_BASE_URL || "https://api.deepseek.com").replace(/\/+$/, "");
    baseUrl = baseUrl.replace(/\/anthropic\/?$/, "");
    const model = (env.ANTHROPIC_MODEL || "deepseek-v4-flash").replace(/\[.*?\]/g, "").trim();
    return {
      apiUrl: baseUrl + "/v1/chat/completions",
      model,
      apiKey: env.ANTHROPIC_AUTH_TOKEN || "",
    };
  } catch {}

  // 3. Environment fallback
  return {
    apiUrl: (process.env.ANTHROPIC_BASE_URL || "https://api.deepseek.com").replace(/\/anthropic\/?$/, "") + "/v1/chat/completions",
    model: (process.env.ANTHROPIC_MODEL || "deepseek-v4-flash").replace(/\[.*?\]/g, "").trim(),
    apiKey: process.env.ANTHROPIC_AUTH_TOKEN || process.env.DEEPSEEK_API_KEY || "",
  };
}

module.exports = { getApiConfig, parseReasonixToml };
