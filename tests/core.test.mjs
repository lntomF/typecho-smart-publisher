import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { pathToFileURL } from "node:url";
import esbuild from "esbuild";

let core;
let tmpDir;

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "tsp-test-"));
  const entry = path.join(tmpDir, "bundle-entry.ts");
  const out = path.join(tmpDir, "core-bundle.mjs");
  const root = process.cwd().replace(/\\/g, "/");
  fs.writeFileSync(
    entry,
    `
    export * from "${root}/src/types.ts";
    export * from "${root}/src/xmlrpc.ts";
    export * from "${root}/src/markdown.ts";
    export * from "${root}/src/classifier.ts";
    export * from "${root}/src/guardrails.ts";
    export * from "${root}/src/reviewer.ts";
    `,
    "utf-8"
  );
  await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    format: "esm",
    platform: "node",
    outfile: out,
  });
  core = await import(pathToFileURL(out).href);
});

after(() => {
  if (tmpDir && fs.existsSync(tmpDir)) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

describe("XML-RPC serialization and parsing", () => {
  it("builds XML-RPC request with UTF-8 strings and base64 binary", () => {
    const longB64 = "A".repeat(160);
    const xml = core.buildXmlRpcCall("metaWeblog.newMediaObject", [
      1,
      "user",
      "pass",
      {
        name: "photo & test.png",
        bits: { __xmlrpc_base64__: longB64 },
        overwrite: true,
      },
    ]);
    assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<methodCall>\n'));
    assert.match(xml, /<methodName>metaWeblog\.newMediaObject<\/methodName>/);
    assert.match(xml, /photo &amp; test\.png/);
    const b64Match = /<base64>\n([\s\S]*?)\n<\/base64>/.exec(xml);
    assert.ok(b64Match);
    assert.ok(b64Match[1].split("\n").every((line) => line.length <= 76));
    assert.match(xml, /<boolean>1<\/boolean>/);
  });

  it("parses nested structs, arrays, Chinese text, and faults", () => {
    const respXml = `<?xml version="1.0" encoding="utf-8"?>
      <methodResponse><params><param><value><array><data>
        <value><struct>
          <member><name>postid</name><value><string>12</string></value></member>
          <member><name>title</name><value><string>测试 &amp; Demo</string></value></member>
          <member><name>categories</name><value><array><data>
            <value><string>Engineering</string></value>
          </data></array></value></member>
        </struct></value>
      </data></array></value></param></params></methodResponse>`;
    const parsed = core.parseXmlRpcResponse(respXml);
    assert.equal(parsed[0].postid, "12");
    assert.equal(parsed[0].title, "测试 & Demo");
    assert.deepEqual(parsed[0].categories, ["Engineering"]);

    const faultXml = `<methodResponse><fault><value><struct>
      <member><name>faultCode</name><value><int>403</int></value></member>
      <member><name>faultString</name><value><string>Bad credentials</string></value></member>
    </struct></value></fault></methodResponse>`;
    assert.throws(() => core.parseXmlRpcResponse(faultXml), /XML-RPC Fault \(403\): Bad credentials/);
  });

  it("executes TypechoXmlRpcClient end-to-end with mock requester", async () => {
    const calls = [];
    const client = new core.TypechoXmlRpcClient(
      "https://example.com",
      "https://example.com/index.php/action/xmlrpc",
      "admin",
      "secret",
      async (req) => {
        calls.push(req.body);
        if (req.body.includes("metaWeblog.getCategories")) {
          return {
            status: 200,
            text: `<methodResponse><params><param><value><array><data>
              <value><struct><member><name>categoryName</name><value><string>Engineering</string></value></member></struct></value>
            </data></array></value></param></params></methodResponse>`,
          };
        }
        if (req.body.includes("metaWeblog.getRecentPosts")) {
          return {
            status: 200,
            text: `<methodResponse><params><param><value><array><data></data></array></value></param></params></methodResponse>`,
          };
        }
        if (req.body.includes("wp.getPages")) {
          return {
            status: 200,
            text: `<methodResponse><params><param><value><array><data>
              <value><struct>
                <member><name>page_id</name><value><string>2</string></value></member>
                <member><name>title</name><value><string>About</string></value></member>
              </struct></value>
            </data></array></value></param></params></methodResponse>`,
          };
        }
        if (req.body.includes("metaWeblog.newPost")) {
          return {
            status: 200,
            text: `<methodResponse><params><param><value><string>42</string></value></param></params></methodResponse>`,
          };
        }
        return { status: 200, text: `<methodResponse><params><param><value><string></string></value></param></params></methodResponse>` };
      }
    );

    const tax = await client.fetchSiteTaxonomy();
    assert.deepEqual(tax.categories, ["Engineering"]);
    assert.equal(tax.pages[0].cid, "2");

    const created = await client.createPost({
      title: "Hello",
      markdownBody: "World",
      categories: ["Engineering"],
      tags: ["notes"],
      publish: true,
    });
    assert.equal(created.postId, "42");
    assert.equal(created.liveUrl, "https://example.com/index.php/archives/42/");
    assert.ok(calls.some((c) => c.includes("&lt;!--markdown--&gt;World")));
  });

  it("surfaces filename and HTTP 413 guidance on oversized media upload", async () => {
    const client = new core.TypechoXmlRpcClient(
      "https://example.com",
      "https://example.com/index.php/action/xmlrpc",
      "admin",
      "secret",
      async () => ({ status: 413, text: "413 Request Entity Too Large" })
    );

    await assert.rejects(
      () => client.uploadMedia("big-chart.png", "AQID", "image/png"),
      /Image "big-chart\.png" upload failed: HTTP 413.*client_max_body_size/
    );
  });
});

describe("Markdown image extraction & outbound rewriting", () => {
  it("extracts Markdown & Wikilink images and rewrites outbound copy only", () => {
    const body = "Intro\n![chart](attachment/wave%201.png)\n![[diagram.png|300]]\n![ext](https://cdn.example.com/a.png)\n";
    const refs = core.extractImageRefs(body);
    assert.equal(refs.length, 2);
    assert.equal(refs[0].decodedTarget, "attachment/wave 1.png");
    assert.equal(refs[0].isWikilink, false);
    assert.equal(refs[1].decodedTarget, "diagram.png");
    assert.equal(refs[1].isWikilink, true);

    const rewritten = core.rewriteOutboundImages(body, {
      "![chart](attachment/wave%201.png)": "https://example.com/uploads/wave1.png",
      "![[diagram.png|300]]": "https://example.com/uploads/diagram.png",
    });
    assert.ok(rewritten.includes("![chart](https://example.com/uploads/wave1.png)"));
    assert.ok(rewritten.includes("![](https://example.com/uploads/diagram.png)"));
    assert.ok(!rewritten.includes("attachment/wave%201.png"));
  });
});

describe("Classifier, guardrails, and independent reviewer", () => {
  const sampleSite = {
    categories: ["Engineering", "Tools", "Uncategorized"],
    tags: ["notes", "tools", "engineering"],
    recentPosts: [
      { cid: "5", title: "Existing Tool Post", slug: "5", postType: "post", status: "publish", categories: ["Tools"], tags: ["tools"] },
    ],
    pages: [
      { cid: "2", title: "About", slug: "about", postType: "page", status: "publish", categories: [], tags: [] },
    ],
  };

  it("classifies Engineering note and uncreated topic fallback cleanly", () => {
    const note = {
      filePath: "engineering/api-design.md",
      title: "TypeScript API Architecture",
      body: "Building a clean database and testing pipeline with Docker.",
      postId: null,
      existingCategories: [],
      existingTags: [],
      existingStatus: null,
      existingSlug: null,
      images: [],
      contentHash: "abc",
    };
    const res = core.classifyNote(note, sampleSite, core.DEFAULT_TAXONOMY, "en");
    assert.equal(res.recommendedCategory, "Engineering");
    assert.ok(res.recommendedTags.includes("engineering"));

    const aiNote = {
      filePath: "ai/agent-evals.md",
      title: "LLM Agent Guardrails and RAG",
      body: "Designing Prompt evaluation and Agent RAG pipelines.",
      postId: null,
      existingCategories: [],
      existingTags: [],
      existingStatus: null,
      existingSlug: null,
      images: [],
      contentHash: "def",
    };
    const aiRes = core.classifyNote(aiNote, sampleSite, core.DEFAULT_TAXONOMY, "en");
    assert.equal(aiRes.recommendedCategory, "Uncategorized");
    assert.equal(aiRes.suggestedNewCategory, "AI & Agents");
  });

  it("blocks leaked secrets and page overwrite while allowing placeholder", () => {
    const secFindings = core.scanSecretsAndPrivacy(
      "password = your_password\napi_key = sk-1234567890abcdef123456\nip = 192.168.1.10\n",
      "en"
    );
    const blocks = secFindings.filter((f) => f.severity === "block");
    const warns = secFindings.filter((f) => f.severity === "warn");
    assert.equal(blocks.length, 1);
    assert.ok(blocks[0].snippet.includes("***REDACTED***"));
    assert.equal(warns.length, 1);

    const pageGuard = core.checkPostIdGuard("2", "My New Post", sampleSite, false, "en");
    assert.equal(pageGuard.findings[0].severity, "block");
    assert.equal(pageGuard.findings[0].ruleId, "POST_ID_IS_PAGE");

    const overrideGuard = core.checkPostIdGuard("2", "My New Post", sampleSite, true, "en");
    assert.equal(overrideGuard.action, "new");
    assert.equal(overrideGuard.findings.length, 0);
  });

  it("reviewer catches unclosed code fence and missing local images", () => {
    const note = {
      filePath: "notes/test.md",
      title: "Code Note",
      body: "```ts\nconst x = 1;\n",
      postId: null,
      existingCategories: [],
      existingTags: [],
      existingStatus: null,
      existingSlug: null,
      images: [
        {
          rawSyntax: "![missing](missing.png)",
          rawTarget: "missing.png",
          decodedTarget: "missing.png",
          filename: "missing.png",
          exists: false,
          isWikilink: false,
          resolvedVaultPath: null,
        },
      ],
      contentHash: "xyz",
    };
    const verdict = core.reviewPreflight({
      note,
      site: sampleSite,
      title: note.title,
      categories: ["Engineering"],
      classification: null,
      securityFindings: [],
      lang: "en",
    });
    assert.equal(verdict.verdict, "block");
    assert.equal(verdict.blockingIssues.length, 1);
    assert.equal(verdict.warnings.length, 1);
  });
});
