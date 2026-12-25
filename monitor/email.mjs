// Lays out an alert as an email. Styles are inline because mail apps ignore stylesheets.
const TONES = { down: "#e0512f", up: "#1f9d6e", test: "#3f69e0" };

const escape = (text) =>
  String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const value = (text) =>
  /^https:\/\/\S+$/.test(text) ? `<a href="${escape(text)}" style="color:#2f55c8">${escape(text)}</a>` : escape(text);

const row = ([label, text]) =>
  `<tr><td style="padding:6px 16px 6px 0;color:#667085;vertical-align:top;white-space:nowrap">${escape(label)}</td>` +
  `<td style="padding:6px 0;color:#14181f">${value(text)}</td></tr>`;

export const plainText = (sections) =>
  sections.map(({ heading, rows }) => [heading, ...rows.map(([label, text]) => `${label}: ${text}`)].join("\n")).join("\n\n");

export function html({ title, tone, sections, page }) {
  const blocks = sections
    .map(({ heading, rows }) =>
      (heading === title ? "" : `<h2 style="margin:24px 0 4px;font-size:17px">${escape(heading)}</h2>`) +
      `<table style="border-collapse:collapse;font-size:15px;line-height:1.45">${rows.map(row).join("")}</table>`)
    .join("");
  return `<!doctype html><html><body style="margin:0;padding:24px 12px;background:#f3f5fa">
<div style="max-width:560px;margin:0 auto;padding:32px;background:#fff;border-top:6px solid ${TONES[tone]};border-radius:6px;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;color:#14181f">
<h1 style="margin:0 0 16px;font-size:26px;line-height:1.2">${escape(title)}</h1>
${blocks}
<p style="margin:28px 0 0"><a href="${page}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#121d44;color:#fff;font-weight:600;text-decoration:none">Open status page</a></p>
</div></body></html>`;
}
