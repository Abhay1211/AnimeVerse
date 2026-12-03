export type SynopsisInlineTag = "i" | "b" | "em" | "strong";

export type SynopsisNode =
    | { type: "text"; text: string }
    | { type: "br" }
    | { type: "tag"; tag: SynopsisInlineTag; children: SynopsisNode[] };

const ALLOWED_INLINE_TAGS = new Set<SynopsisInlineTag>([
    "i",
    "b",
    "em",
    "strong",
]);

const VOID_OR_SKIPPED_CONTENT_TAGS = new Set(["script", "style"]);

function decodeHtmlEntities(input: string): string {
    return input.replace(
        /&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos|nbsp);/g,
        (full, entity: string) => {
            switch (entity) {
                case "amp":
                    return "&";
                case "lt":
                    return "<";
                case "gt":
                    return ">";
                case "quot":
                    return '"';
                case "apos":
                    return "'";
                case "nbsp":
                    return " ";
                default: {
                    if (entity.startsWith("#x") || entity.startsWith("#X")) {
                        const code = Number.parseInt(entity.slice(2), 16);
                        return Number.isFinite(code) && code > 0 && code <= 0x10ffff
                            ? String.fromCodePoint(code)
                            : full;
                    }
                    if (entity.startsWith("#")) {
                        const code = Number.parseInt(entity.slice(1), 10);
                        return Number.isFinite(code) && code > 0 && code <= 0x10ffff
                            ? String.fromCodePoint(code)
                            : full;
                    }
                    return full;
                }
            }
        }
    );
}

/**
 * Deterministic state-machine HTML tokenizer/tree builder for external AniList
 * synopsis strings. Preserves ONLY `<i>`, `<b>`, `<em>`, `<strong>`, and `<br>`,
 * strips all attributes and all other elements (including `<script>`, `<style>`,
 * `<svg>`, `<math>`, `<img>`, `<a>`, malformed/nested tags), and returns an AST
 * suitable for pure React JSX rendering without `dangerouslySetInnerHTML`.
 */
export function parseSynopsisNodes(raw: string): SynopsisNode[] {
    const rootChildren: SynopsisNode[] = [];
    const stack: { tag: SynopsisInlineTag; children: SynopsisNode[] }[] = [];

    const pushNode = (node: SynopsisNode) => {
        if (stack.length > 0) {
            stack[stack.length - 1].children.push(node);
        } else {
            rootChildren.push(node);
        }
    };

    const pushText = (text: string) => {
        if (!text) return;
        const decoded = decodeHtmlEntities(text);
        if (!decoded) return;
        const target =
            stack.length > 0 ? stack[stack.length - 1].children : rootChildren;
        const prev = target[target.length - 1];
        if (prev && prev.type === "text") {
            prev.text += decoded;
        } else {
            target.push({ type: "text", text: decoded });
        }
    };

    let i = 0;
    const len = raw.length;

    while (i < len) {
        const lt = raw.indexOf("<", i);
        if (lt === -1) {
            pushText(raw.slice(i));
            break;
        }

        if (lt > i) {
            pushText(raw.slice(i, lt));
        }

        // Find end of tag, respecting quoted attribute values
        let j = lt + 1;
        let quote: string | null = null;
        while (j < len) {
            const ch = raw[j];
            if (quote) {
                if (ch === quote) quote = null;
            } else if (ch === '"' || ch === "'") {
                quote = ch;
            } else if (ch === ">") {
                break;
            } else if (ch === "<") {
                // Malformed unclosed `<` before another `<` — treat prefix as text
                break;
            }
            j++;
        }

        if (j >= len || raw[j] !== ">") {
            // Unclosed `<` — emit literal `<` as text and continue safely
            pushText("<");
            i = lt + 1;
            continue;
        }

        const rawTag = raw.slice(lt + 1, j).trim();
        i = j + 1;

        if (!rawTag || rawTag.startsWith("!") || rawTag.startsWith("?")) {
            // HTML comments, DOCTYPE, processing instructions -> drop
            continue;
        }

        const isClosing = rawTag.startsWith("/");
        const namePart = isClosing ? rawTag.slice(1).trim() : rawTag;
        const nameMatch = /^([a-zA-Z][a-zA-Z0-9-]*)/.exec(namePart);
        if (!nameMatch) {
            continue;
        }

        const tagName = nameMatch[1].toLowerCase();

        // Skip entire contents of <script>...</script> or <style>...</style>
        if (!isClosing && VOID_OR_SKIPPED_CONTENT_TAGS.has(tagName)) {
            const closeRe = new RegExp(`</${tagName}\\b[^>]*>`, "i");
            const closeMatch = closeRe.exec(raw.slice(i));
            if (closeMatch) {
                i += closeMatch.index + closeMatch[0].length;
            } else {
                // Unclosed <script>/<style> — discard remainder safely
                break;
            }
            continue;
        }

        if (tagName === "br" && !isClosing) {
            pushNode({ type: "br" });
            continue;
        }

        if (!ALLOWED_INLINE_TAGS.has(tagName as SynopsisInlineTag)) {
            continue;
        }

        const safeTag = tagName as SynopsisInlineTag;
        if (!isClosing) {
            const frame = { tag: safeTag, children: [] as SynopsisNode[] };
            stack.push(frame);
        } else {
            // Unwind matching tag from stack
            for (let s = stack.length - 1; s >= 0; s--) {
                if (stack[s].tag === safeTag) {
                    const closed = stack.splice(s);
                    // Re-nest any unclosed inner tags cleanly
                    for (let k = closed.length - 1; k >= 1; k--) {
                        closed[k - 1].children.push({
                            type: "tag",
                            tag: closed[k].tag,
                            children: closed[k].children,
                        });
                    }
                    pushNode({
                        type: "tag",
                        tag: closed[0].tag,
                        children: closed[0].children,
                    });
                    break;
                }
            }
        }
    }

    // Flush any unclosed inline tags cleanly
    while (stack.length > 0) {
        const top = stack.pop()!;
        pushNode({
            type: "tag",
            tag: top.tag,
            children: top.children,
        });
    }

    return rootChildren;
}

/**
 * Splits AniList synopsis HTML/text into paragraph AST blocks so
 * multi-paragraph descriptions render cleanly without `dangerouslySetInnerHTML`.
 */
export function splitSynopsisParagraphNodes(
    raw: string | null | undefined
): SynopsisNode[][] {
    if (!raw) return [];
    const trimmed = raw.trim();
    if (!trimmed) return [];

    let blocks: string[];
    if (/<p\b[^>]*>/i.test(trimmed)) {
        blocks = trimmed
            .replace(/<\/p>/gi, "\n\n")
            .replace(/<p\b[^>]*>/gi, "")
            .split(/\n{2,}/)
            .map((part) => part.trim())
            .filter(Boolean);
    } else {
        const normalized = trimmed.replace(/(?:<br\s*\/?>\s*){2,}/gi, "\n\n");
        blocks = normalized
            .split(/\n{2,}/)
            .map((part) =>
                part
                    .replace(/^(?:<br\s*\/?>\s*)+|(?:<br\s*\/?>\s*)+$/gi, "")
                    .trim()
            )
            .filter(Boolean);
    }

    const effective = blocks.length > 0 ? blocks : [trimmed];
    return effective
        .map((block) => parseSynopsisNodes(block))
        .filter((nodes) => nodes.length > 0);
}
