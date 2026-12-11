#!/usr/bin/env bash
set -euo pipefail

API_URL="${API_URL:-http://localhost:4000}"

node -e '
const API_URL = process.env.API_URL || "http://localhost:4000";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";

function makePdf(text) {
  const escaped = text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const stream = `BT\n/F1 12 Tf\n72 720 Td\n(${escaped}) Tj\nET\n`;
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
    `4 0 obj\n<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}endstream\nendobj\n`,
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f\r\n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n\r\n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, "utf8");
}

async function jsonReq(path, opts = {}) {
  const res = await fetch(`${API_URL}${path}`, opts);
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

async function uploadPdf(token, title, text) {
  const form = new FormData();
  form.append("title", title);
  form.append("file", new Blob([makePdf(text)], { type: "application/pdf" }), "test.pdf");
  return jsonReq("/api/documents", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
}

async function main() {
  const stamp = Date.now();
  const signupA = await jsonReq("/api/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: `verify-a-${stamp}@example.com`, password: "Password123!" }),
  });
  const signupB = await jsonReq("/api/auth/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: `verify-b-${stamp}@example.com`, password: "Password123!" }),
  });

  if (signupA.status !== 201 || signupB.status !== 201) {
    console.error("Setup failed:", { signupA, signupB });
    process.exit(1);
  }

  const tokenA = signupA.body.accessToken;
  const tokenB = signupB.body.accessToken;
  let allPassed = true;

  // Check 1: Versioning
  let v1Id = null;
  let v2Id = null;
  let chatId = null;
  try {
    if (!GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY env var is required to verify live answer generation.");
    }
    const saveKey = await jsonReq("/api/settings/api-key", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        provider: "gemini",
        model: "gemini-3.5-flash-lite",
        apiKey: GEMINI_API_KEY,
      }),
    });
    if (saveKey.status !== 200) throw new Error(`Save key failed: ${JSON.stringify(saveKey)}`);

    const docTitle = `Verify Policy ${stamp}`;
    const v1 = await uploadPdf(tokenA, docTitle, "The company return policy is 30 days from purchase.");
    if (v1.status !== 201 || v1.body.version !== 1) {
      throw new Error(`v1 upload failed: ${JSON.stringify(v1)}`);
    }
    v1Id = v1.body.id;

    const v2 = await uploadPdf(tokenA, docTitle, "The company return policy is 45 days from purchase.");
    if (v2.status !== 201 || v2.body.version !== 2) {
      throw new Error(`v2 upload failed: ${JSON.stringify(v2)}`);
    }
    v2Id = v2.body.id;

    const listA = await jsonReq("/api/documents", {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    const activeIds = (listA.body.documents || []).map((d) => d.id);
    if (!activeIds.includes(v2Id) || activeIds.includes(v1Id)) {
      throw new Error(`Active list should include v2 and exclude v1: ${JSON.stringify(activeIds)}`);
    }

    const chatRes = await jsonReq("/api/chats", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({ documentId: v2Id }),
    });
    if (chatRes.status !== 201 && chatRes.status !== 200) {
      throw new Error(`Create chat failed: ${JSON.stringify(chatRes)}`);
    }
    chatId = chatRes.body.chat.id;

    const askRes = await jsonReq(`/api/chats/${chatId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({ question: "what is the policy" }),
    });
    if (askRes.status !== 201) {
      throw new Error(`Ask failed: ${JSON.stringify(askRes)}`);
    }
    const answer = askRes.body.message?.content || "";
    const citations = askRes.body.message?.citations || [];
    const has45 = answer.includes("45");
    const has30 = answer.includes("30");
    if (!has45 || has30 || citations.length === 0) {
      throw new Error(`Expected 45 days without 30 days; got answer="${answer}" citations=${JSON.stringify(citations)}`);
    }

    console.log("PASS: 1. Versioning (v2 supersedes v1; answer says 45 days with v2 citations only)");
  } catch (err) {
    allPassed = false;
    console.log(`FAIL: 1. Versioning (${err.message})`);
  }

  // Check 2: Isolation (User B cannot read, chat with, or delete User A document -> 404)
  try {
    if (!v2Id || !chatId) throw new Error("Missing v2Id/chatId from Check 1");
    const checks = await Promise.all([
      jsonReq(`/api/documents/${v2Id}/status`, { headers: { Authorization: `Bearer ${tokenB}` } }),
      jsonReq("/api/chats", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenB}` },
        body: JSON.stringify({ documentId: v2Id }),
      }),
      jsonReq(`/api/chats/${chatId}/messages`, { headers: { Authorization: `Bearer ${tokenB}` } }),
      jsonReq(`/api/chats/${chatId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenB}` },
        body: JSON.stringify({ question: "leak?" }),
      }),
      jsonReq(`/api/documents/${v2Id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${tokenB}` },
      }),
    ]);

    const bad = checks.filter((c) => c.status !== 404);
    if (bad.length > 0) {
      throw new Error(`Expected all 404 for User B, got statuses: ${checks.map((c) => c.status).join(",")}`);
    }
    console.log("PASS: 3. Isolation (User B received 404 on read, chat, ask, and delete)");
  } catch (err) {
    allPassed = false;
    console.log(`FAIL: 3. Isolation (${err.message})`);
  }

  // Check 3: Deletion (cascades chunks, chats, messages and returns counts)
  try {
    if (!v2Id || !chatId) throw new Error("Missing v2Id/chatId");
    const delRes = await jsonReq(`/api/documents/${v2Id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    if (
      delRes.status !== 200 ||
      !delRes.body.deleted ||
      !(delRes.body.deletedChunks > 0) ||
      !(delRes.body.deletedChats >= 1)
    ) {
      throw new Error(`Unexpected delete response: ${JSON.stringify(delRes)}`);
    }

    const afterChat = await jsonReq(`/api/chats/${chatId}/messages`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    if (afterChat.status !== 404) {
      throw new Error(`Expected 404 for cascaded chat after delete, got ${afterChat.status}`);
    }

    if (v1Id) {
      await jsonReq(`/api/documents/${v1Id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${tokenA}` },
      });
    }

    console.log(
      `PASS: 2. Deletion (deleted with ${delRes.body.deletedChunks} chunks and ${delRes.body.deletedChats} chats; chat cascaded to 404)`
    );
  } catch (err) {
    allPassed = false;
    console.log(`FAIL: 2. Deletion (${err.message})`);
  }

  process.exit(allPassed ? 0 : 1);
}

main();
'
