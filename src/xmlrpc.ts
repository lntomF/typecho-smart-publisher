import type { RemotePostSummary, SiteTaxonomy } from "./types";

export interface XmlRpcBinary {
  __xmlrpc_base64__: string;
}

export type XmlRpcValue =
  | string
  | number
  | boolean
  | null
  | XmlRpcBinary
  | XmlRpcValue[]
  | { [key: string]: XmlRpcValue };

export type HttpRequester = (options: {
  url: string;
  method: "POST";
  headers: Record<string, string>;
  body: string;
}) => Promise<{ status: number; text: string }>;

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function unescapeXml(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function encodeValue(val: XmlRpcValue): string {
  if (val === null || val === undefined) {
    return "<value><string></string></value>";
  }
  if (typeof val === "boolean") {
    return `<value><boolean>${val ? 1 : 0}</boolean></value>`;
  }
  if (typeof val === "number") {
    if (Number.isInteger(val)) {
      return `<value><int>${val}</int></value>`;
    }
    return `<value><double>${val}</double></value>`;
  }
  if (typeof val === "string") {
    return `<value><string>${escapeXml(val)}</string></value>`;
  }
  if (
    typeof val === "object" &&
    "__xmlrpc_base64__" in val &&
    typeof val.__xmlrpc_base64__ === "string"
  ) {
    const wrapped = val.__xmlrpc_base64__.replace(/(.{76})/g, "$1\n").trimEnd();
    return `<value><base64>\n${wrapped}\n</base64></value>`;
  }
  if (Array.isArray(val)) {
    const items = val.map((item) => encodeValue(item)).join("");
    return `<value><array><data>${items}</data></array></value>`;
  }
  const members = Object.entries(val)
    .map(([k, v]) => `<member><name>${escapeXml(k)}</name>${encodeValue(v)}</member>`)
    .join("");
  return `<value><struct>${members}</struct></value>`;
}

export function buildXmlRpcCall(methodName: string, params: XmlRpcValue[]): string {
  const paramsXml = params.map((p) => `<param>\n${encodeValue(p)}\n</param>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<methodCall>\n<methodName>${escapeXml(
    methodName
  )}</methodName>\n<params>\n${paramsXml}\n</params>\n</methodCall>`;
}

interface XmlNode {
  tag: string;
  text: string;
  children: XmlNode[];
}

function parseXmlTree(xml: string): XmlNode {
  const cleaned = xml.replace(/<\?[\s\S]*?\?>/g, "").replace(/<!--[\s\S]*?-->/g, "");
  const root: XmlNode = { tag: "__root__", text: "", children: [] };
  const stack: XmlNode[] = [root];

  const tokenRe = /<!\[CDATA\[[\s\S]*?\]\]>|<\/?[A-Za-z0-9_.:-]+(?:\s+[^>]*)?\s*\/?>|[^<]+/g;
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(cleaned)) !== null) {
    const token = match[0];
    if (token.startsWith("<![CDATA[")) {
      stack[stack.length - 1].text += token.slice(9, -3);
      continue;
    }
    if (token.startsWith("</")) {
      const tagName = token.slice(2, -1).trim();
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tag === tagName) {
          stack.length = i;
          break;
        }
      }
      continue;
    }
    if (token.startsWith("<")) {
      const selfClosing = token.endsWith("/>");
      const inner = token.slice(1, selfClosing ? -2 : -1).trim();
      const tagName = inner.split(/\s+/)[0];
      const node: XmlNode = { tag: tagName, text: "", children: [] };
      stack[stack.length - 1].children.push(node);
      if (!selfClosing) {
        stack.push(node);
      }
      continue;
    }
    stack[stack.length - 1].text += unescapeXml(token);
  }
  return root;
}

function decodeValueNode(node: XmlNode): XmlRpcValue {
  if (node.children.length === 0) {
    return node.text;
  }
  const child = node.children[0];
  switch (child.tag) {
    case "string":
    case "dateTime.iso8601":
    case "base64":
      return child.text;
    case "int":
    case "i4":
    case "i8":
      return parseInt(child.text.trim(), 10) || 0;
    case "double":
      return parseFloat(child.text.trim()) || 0;
    case "boolean":
      return child.text.trim() === "1" || child.text.trim().toLowerCase() === "true";
    case "nil":
      return null;
    case "array": {
      const dataNode = child.children.find((c) => c.tag === "data");
      if (!dataNode) return [];
      return dataNode.children.filter((c) => c.tag === "value").map(decodeValueNode);
    }
    case "struct": {
      const obj: Record<string, XmlRpcValue> = {};
      for (const m of child.children) {
        if (m.tag !== "member") continue;
        const nameNode = m.children.find((c) => c.tag === "name");
        const valNode = m.children.find((c) => c.tag === "value");
        if (nameNode && valNode) {
          obj[nameNode.text.trim()] = decodeValueNode(valNode);
        }
      }
      return obj;
    }
    default:
      return child.text;
  }
}

export function parseXmlRpcResponse(xmlText: string): XmlRpcValue {
  const tree = parseXmlTree(xmlText);
  const resp = tree.children.find((c) => c.tag === "methodResponse");
  if (!resp) {
    throw new Error("Invalid XML-RPC response: missing <methodResponse>.");
  }
  const fault = resp.children.find((c) => c.tag === "fault");
  if (fault) {
    const valNode = fault.children.find((c) => c.tag === "value");
    const faultObj = valNode ? (decodeValueNode(valNode) as Record<string, XmlRpcValue>) : {};
    const code = faultObj.faultCode ?? "unknown";
    const msg = faultObj.faultString ?? "XML-RPC fault";
    throw new Error(`XML-RPC Fault (${String(code)}): ${String(msg)}`);
  }
  const params = resp.children.find((c) => c.tag === "params");
  if (!params) {
    return null;
  }
  const param = params.children.find((c) => c.tag === "param");
  const val = param?.children.find((c) => c.tag === "value");
  return val ? decodeValueNode(val) : null;
}

export function ensureTypechoMarkdownPrefix(body: string): string {
  if (body.trimStart().startsWith("<!--markdown-->")) {
    return body;
  }
  return `<!--markdown-->${body}`;
}

export class TypechoXmlRpcClient {
  constructor(
    private readonly siteUrl: string,
    private readonly xmlrpcUrl: string,
    private readonly username: string,
    private readonly password: string,
    private readonly requester: HttpRequester
  ) {}

  private async call(methodName: string, params: XmlRpcValue[]): Promise<XmlRpcValue> {
    const body = buildXmlRpcCall(methodName, params);
    const res = await this.requester({
      url: this.xmlrpcUrl,
      method: "POST",
      headers: {
        "Content-Type": "text/xml; charset=utf-8",
      },
      body,
    });
    if (res.status === 413) {
      throw new Error(
        "HTTP 413 (Request Entity Too Large): payload exceeds server upload limit. Increase Nginx client_max_body_size and PHP post_max_size/upload_max_filesize, or compress large images."
      );
    }
    if (res.status >= 400) {
      const cleanSnippet = (res.text || "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 160);
      const detail = cleanSnippet ? ` (${cleanSnippet})` : "";
      throw new Error(`HTTP ${res.status} from XML-RPC endpoint.${detail}`);
    }
    return parseXmlRpcResponse(res.text);
  }

  private buildPostUrl(postId: string, slug?: string | null): string {
    const base = this.siteUrl.replace(/\/+$/, "");
    const ident = (slug || "").trim() || postId;
    return `${base}/index.php/archives/${ident}/`;
  }

  async fetchSiteTaxonomy(): Promise<SiteTaxonomy> {
    const rawCats = await this.call("metaWeblog.getCategories", [
      1,
      this.username,
      this.password,
    ]);
    const categories: string[] = [];
    if (Array.isArray(rawCats)) {
      for (const item of rawCats) {
        if (item && typeof item === "object" && !Array.isArray(item)) {
          const rec = item as Record<string, XmlRpcValue>;
          const name = String(rec.categoryName || rec.description || rec.name || "").trim();
          if (name && !categories.includes(name)) {
            categories.push(name);
          }
        }
      }
    }

    const rawPosts = await this.call("metaWeblog.getRecentPosts", [
      1,
      this.username,
      this.password,
      50,
    ]);
    const recentPosts: RemotePostSummary[] = [];
    const tags: string[] = [];
    if (Array.isArray(rawPosts)) {
      for (const p of rawPosts) {
        if (!p || typeof p !== "object" || Array.isArray(p)) continue;
        const rec = p as Record<string, XmlRpcValue>;
        const cid = String(rec.postid ?? "").trim();
        const cats = Array.isArray(rec.categories)
          ? rec.categories.map((c) => String(c).trim()).filter(Boolean)
          : [];
        const rawKw = String(rec.mt_keywords ?? "");
        const pTags = rawKw
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);
        for (const t of pTags) {
          if (!tags.includes(t)) tags.push(t);
        }
        recentPosts.push({
          cid,
          title: String(rec.title ?? "").trim(),
          slug: String(rec.wp_slug ?? "").trim() || null,
          postType: "post",
          status: String(rec.post_status ?? "publish"),
          categories: cats,
          tags: pTags,
        });
      }
    }

    const pages: RemotePostSummary[] = [];
    try {
      const rawPages = await this.call("wp.getPages", [1, this.username, this.password, 50]);
      if (Array.isArray(rawPages)) {
        for (const pg of rawPages) {
          if (!pg || typeof pg !== "object" || Array.isArray(pg)) continue;
          const rec = pg as Record<string, XmlRpcValue>;
          const cid = String(rec.page_id ?? rec.postid ?? "").trim();
          pages.push({
            cid,
            title: String(rec.title ?? "").trim(),
            slug: String(rec.wp_slug ?? "").trim() || null,
            postType: "page",
            status: String(rec.page_status ?? "publish"),
            categories: [],
            tags: [],
          });
        }
      }
    } catch {
      // Some Typecho configurations restrict wp.getPages; fail gracefully
    }

    return { categories, tags, recentPosts, pages };
  }

  async uploadMedia(filename: string, base64Data: string, mimeType: string): Promise<string> {
    const payload: Record<string, XmlRpcValue> = {
      name: filename,
      type: mimeType,
      bits: { __xmlrpc_base64__: base64Data },
      overwrite: true,
    };
    try {
      const res = await this.call("metaWeblog.newMediaObject", [
        1,
        this.username,
        this.password,
        payload,
      ]);
      if (!res || typeof res !== "object" || Array.isArray(res) || !("url" in res) || !res.url) {
        throw new Error("Typecho newMediaObject did not return a valid URL.");
      }
      return String(res.url);
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      throw new Error(`Image "${filename}" upload failed: ${detail}`);
    }
  }

  async createPost(params: {
    title: string;
    markdownBody: string;
    categories: string[];
    tags: string[];
    slug?: string | null;
    publish: boolean;
  }): Promise<{ postId: string; liveUrl: string }> {
    const content: Record<string, XmlRpcValue> = {
      title: params.title,
      description: ensureTypechoMarkdownPrefix(params.markdownBody),
      categories: params.categories,
      mt_keywords: params.tags.join(", "),
      post_status: params.publish ? "publish" : "draft",
    };
    if (params.slug) {
      content.wp_slug = params.slug;
    }
    const rawId = await this.call("metaWeblog.newPost", [
      1,
      this.username,
      this.password,
      content,
      params.publish,
    ]);
    const postId = String(rawId).trim();
    return { postId, liveUrl: this.buildPostUrl(postId, params.slug) };
  }

  async editPost(params: {
    postId: string;
    title: string;
    markdownBody: string;
    categories: string[];
    tags: string[];
    slug?: string | null;
    publish: boolean;
  }): Promise<string> {
    const content: Record<string, XmlRpcValue> = {
      title: params.title,
      description: ensureTypechoMarkdownPrefix(params.markdownBody),
      categories: params.categories,
      mt_keywords: params.tags.join(", "),
      post_status: params.publish ? "publish" : "draft",
    };
    if (params.slug) {
      content.wp_slug = params.slug;
    }
    await this.call("metaWeblog.editPost", [
      params.postId,
      this.username,
      this.password,
      content,
      params.publish,
    ]);
    return this.buildPostUrl(params.postId, params.slug);
  }
}
