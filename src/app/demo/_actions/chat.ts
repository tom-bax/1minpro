"use server";

// Server Action : édition du devis de démo en langage naturel.
// AUTONOME : aucune auth, aucune DB, aucune dépendance à env.ts.
// Claude (tool_use) si ANTHROPIC_API_KEY présent, sinon repli déterministe.
// Ne renvoie jamais d'échec : au pire, devis inchangé + message d'aide.

import { createAnthropicClient } from "@/lib/ai/client";
import { AI_TIMEOUT_MS } from "@/lib/ai/config";
import type { DevisContenu } from "@/types/devis";
import { CHAT_TOOLS } from "@/lib/ai/chat/tools";
import { applyToolOps } from "@/lib/ai/chat/diff-engine";
import {
  applyNaturalEdit,
  buildChatSystemPrompt,
  type ChatEditResult,
  type ChatMessage,
  type ToolOp,
} from "@/lib/demo/chat";
import { getTrade } from "@/lib/demo/trades";

const MODEL = "claude-sonnet-4-6";

export interface ChatEditInput {
  tradeId: string;
  contenu: DevisContenu;
  message: string;
  history?: ChatMessage[];
}

export interface ChatEditResponse extends ChatEditResult {
  source: "ai" | "demo";
}

async function editWithClaude(
  input: ChatEditInput,
  apiKey: string
): Promise<ChatEditResponse> {
  const trade = getTrade(input.tradeId);
  const tradeLabel = trade?.label ?? "du bâtiment";
  const client = createAnthropicClient(apiKey, AI_TIMEOUT_MS.demo);

  // L'API exige que la conversation COMMENCE par un message "user" et alterne.
  // On retire donc les messages d'accueil / assistant en tête de l'historique.
  const recent = (input.history ?? []).slice(-6);
  while (recent.length && recent[0].role !== "user") recent.shift();
  const history = recent.map((m) => ({ role: m.role, content: m.content }));

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1536,
    system: [
      {
        type: "text",
        text: buildChatSystemPrompt(tradeLabel, input.contenu),
        cache_control: { type: "ephemeral" },
      },
    ],
    tools: CHAT_TOOLS,
    messages: [
      ...history,
      { role: "user" as const, content: input.message },
    ],
  });

  const ops: ToolOp[] = [];
  let text = "";
  for (const block of response.content) {
    if (block.type === "text") text += block.text;
    else if (block.type === "tool_use") {
      ops.push({ tool: block.name, input: block.input as Record<string, unknown> });
    }
  }

  const contenu = ops.length ? applyToolOps(input.contenu, ops) : input.contenu;
  const reply =
    text.trim() ||
    (ops.length ? "C'est fait." : "Dis-moi ce que tu veux modifier sur le devis.");

  return { contenu, reply, ops, applied: ops.length > 0, source: "ai" };
}

export async function chatEditDemoDevis(
  input: ChatEditInput
): Promise<ChatEditResponse> {
  const message = (input.message ?? "").trim();
  if (!message) {
    return {
      contenu: input.contenu,
      reply: "Dis-moi ce que tu veux changer (ex. « enlève la baignoire »).",
      ops: [],
      applied: false,
      source: "demo",
    };
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (apiKey) {
    try {
      return await editWithClaude({ ...input, message }, apiKey);
    } catch (err) {
      console.error("[chatEditDemoDevis] repli déterministe:", err);
    }
  }

  const result = applyNaturalEdit(input.contenu, message, input.tradeId);
  return { ...result, source: "demo" };
}
