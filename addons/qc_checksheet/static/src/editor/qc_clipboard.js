/** @odoo-module **/

import { escape } from "@web/core/utils/strings";

function linesToHtml(text) {
    const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
    return lines.map((line) => `<p>${escape(line)}</p>`).join("");
}

// What starts a new paragraph. Anything else is text inside one.
const BLOCK_TAGS = new Set([
    "P", "DIV", "LI", "UL", "OL", "H1", "H2", "H3", "H4", "H5", "H6", "BLOCKQUOTE", "PRE",
    "TABLE", "TBODY", "THEAD", "TR", "TD", "TH",
]);
const SKIPPED_TAGS = new Set(["STYLE", "SCRIPT", "IMG"]);
// The colors Word writes for "automatic": plain text, not a color somebody chose.
const DEFAULT_COLORS = new Set(["", "windowtext", "auto", "inherit", "initial", "currentcolor", "black", "#000", "#000000", "rgb(0,0,0)"]);

/** The formatting an element adds to what it holds: bold, italic, underline, strike, sub/superscript, color. */
function formatOf(element, inherited) {
    const format = { ...inherited };
    switch (element.tagName) {
        case "B": case "STRONG": format.bold = true; break;
        case "I": case "EM": format.italic = true; break;
        case "U": case "INS": format.underline = true; break;
        case "S": case "STRIKE": case "DEL": format.strike = true; break;
        case "SUB": format.sub = true; break;
        case "SUP": format.sup = true; break;
        case "FONT": if (element.getAttribute("color")) { format.color = element.getAttribute("color"); } break;
    }
    // Word says it with a style on a span rather than with a tag.
    const style = element.style;
    if (style) {
        if (style.fontWeight) {
            format.bold = style.fontWeight === "bold" || style.fontWeight === "bolder" || parseInt(style.fontWeight, 10) >= 600;
        }
        if (style.fontStyle) {
            format.italic = style.fontStyle === "italic" || style.fontStyle === "oblique";
        }
        if (style.textDecorationLine || style.textDecoration) {
            const decoration = style.textDecorationLine || style.textDecoration;
            format.underline = format.underline || decoration.includes("underline");
            format.strike = format.strike || decoration.includes("line-through");
        }
        if (style.verticalAlign === "sub" || style.verticalAlign === "super") {
            format[style.verticalAlign === "sub" ? "sub" : "sup"] = true;
        }
        if (style.color) {
            format.color = style.color;
        }
    }
    return format;
}

function isDefaultColor(color) {
    return DEFAULT_COLORS.has((color || "").replace(/\s+/g, "").toLowerCase());
}

/** Escaped text wrapped in the tags of its formatting. */
function formatted(text, format) {
    let html = escape(text);
    for (const [flag, tag] of [["sub", "sub"], ["sup", "sup"], ["strike", "s"], ["underline", "u"], ["italic", "i"], ["bold", "b"]]) {
        if (format[flag]) {
            html = `<${tag}>${html}</${tag}>`;
        }
    }
    if (format.color && !isDefaultColor(format.color)) {
        html = `<span style="color: ${escape(format.color)};">${html}</span>`;
    }
    return html;
}

/**
 * One table cell as Html: a paragraph for each paragraph of the cell, a line break for each <br> inside it
 * (Shift+Enter in Word), and the text's own bold, italic, underline, strike, sub/superscript and color. The
 * rest of what Word writes (fonts, sizes, margins, its own tags) is left behind, because it doesn't survive
 * the report's narrow columns.
 */
function cellToHtml(cell) {
    const paragraphs = [];
    let current = "";
    const flush = () => {
        const html = current.replace(/^(\s|<br>)+|(\s|<br>)+$/g, "");
        current = "";
        if (html.replace(/<[^>]*>/g, "").trim()) {
            paragraphs.push(html);
        }
    };
    const walk = (node, format) => {
        if (node.nodeType === Node.TEXT_NODE) {
            // Newlines inside the source are not line breaks: only the <br> and the paragraphs are.
            let text = node.textContent.replace(/\s+/g, " ");
            // No space after a line break: it would indent the new line.
            if (current.endsWith("<br>")) {
                text = text.replace(/^ /, "");
            }
            if (text.trim() || (text && current && !current.endsWith(" "))) {
                current += formatted(text, format);
            }
            return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE || SKIPPED_TAGS.has(node.tagName)) {
            return;
        }
        if (node.tagName === "BR") {
            // Nor a space before it, left by the source's own line end.
            current = current.replace(/\s+$/, "") + "<br>";
            return;
        }
        // The bullet or number Word draws in front of a list item is not text of it.
        if ((node.getAttribute("style") || "").replace(/\s+/g, "").toLowerCase().includes("mso-list:ignore")) {
            return;
        }
        const own = formatOf(node, format);
        const isBlock = BLOCK_TAGS.has(node.tagName);
        if (isBlock) {
            flush();
        }
        node.childNodes.forEach((child) => walk(child, own));
        if (isBlock) {
            flush();
        }
    };
    walk(cell, {});
    flush();
    return paragraphs.map((html) => `<p>${html}</p>`).join("");
}

/**
 * Rows of cells if the clipboard holds a table copied from Word or Excel, else
 * null, so a plain paste (text, a single cell, an image) stays with the editor.
 * Each cell comes back as Html, with the formatting of its text (see cellToHtml).
 *
 * @param {DataTransfer} clipboardData
 * @returns {string[][]|null}
 */
export function parseClipboardRows(clipboardData) {
    const html = clipboardData.getData("text/html");
    let rows = null;
    if (html && html.includes("<table")) {
        const table = new DOMParser().parseFromString(html, "text/html").querySelector("table");
        rows = [...table.rows].map((row) => [...row.cells].map(cellToHtml));
    } else {
        const text = clipboardData.getData("text/plain");
        if (text.includes("\t")) {
            rows = text
                .replace(/\r/g, "")
                .split("\n")
                .filter((row) => row.trim())
                .map((row) => row.split("\t").map(linesToHtml));
        }
    }
    if (!rows || !rows.length || (rows.length === 1 && rows[0].length === 1)) {
        return null;
    }
    return rows;
}
