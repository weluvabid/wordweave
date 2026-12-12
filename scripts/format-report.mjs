#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import process from "node:process";

const RESET = "\u001b[0m";
const BOLD = "\u001b[1m";
const DIM = "\u001b[2m";
const GREEN = "\u001b[32m";
const RED = "\u001b[31m";

function usage() {
  process.stderr.write("Usage: pnpm format:report [report.json] [--top <count>] [--full-paths]\n");
  process.exit(2);
}

function parseArgs(args) {
  if (args[0] === "--") args = args.slice(1);

  const options = {
    input: "reports/collisions.json",
    top: Number.POSITIVE_INFINITY,
    fullPaths: false,
  };
  let inputProvided = false;

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];

    if (argument === "--full-paths") {
      options.fullPaths = true;
    } else if (argument === "--top") {
      const raw = args[++index];
      const value = Number(raw);

      if (!raw || !Number.isSafeInteger(value) || value < 1) {
        throw new Error("--top must be a positive integer");
      }

      options.top = value;
    } else if (!argument.startsWith("--") && !inputProvided) {
      options.input = argument;
      inputProvided = true;
    } else {
      usage();
    }
  }

  options.input = resolve(options.input);
  return options;
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(value);
}

function colorize(value, color, enabled) {
  return enabled ? `${color}${value}${RESET}` : value;
}

function truncate(value, width) {
  const text = String(value);

  if (text.length <= width) return text;
  if (width <= 1) return "…".slice(0, width);

  const left = Math.ceil((width - 1) / 2);
  const right = Math.floor((width - 1) / 2);
  return `${text.slice(0, left)}…${right > 0 ? text.slice(-right) : ""}`;
}

function cell(value, width, align = "left") {
  const text = truncate(value, width);
  return align === "right" ? text.padStart(width) : text.padEnd(width);
}

function renderTable(columns, rows, terminalWidth, color) {
  const availableWidth = Math.max(60, terminalWidth);
  const fixedWidth = columns.reduce((sum, column) => sum + (column.width ?? 0), 0);
  const flexible = columns.filter((column) => column.flex);
  const flexibleWidth = flexible.length
    ? Math.max(12, availableWidth - fixedWidth - columns.length * 3 - 1)
    : 0;
  const resolved = columns.map((column) => ({
    ...column,
    width: column.flex ? flexibleWidth : column.width,
  }));
  const horizontal = (left, middle, right, fill = "─") =>
    `${left}${resolved.map((column) => fill.repeat(column.width + 2)).join(middle)}${right}`;
  const renderRow = (values, header = false) => {
    const cells = values.map((value, index) => {
      const column = resolved[index];
      const rendered = cell(value, column.width, column.align);
      return ` ${header ? colorize(rendered, BOLD, color) : rendered} `;
    });
    return `│${cells.join("│")}│`;
  };

  process.stdout.write(`${horizontal("┌", "┬", "┐")}\n`);
  process.stdout.write(
    `${renderRow(
      resolved.map((column) => column.title),
      true,
    )}\n`,
  );
  process.stdout.write(`${horizontal("├", "┼", "┤")}\n`);
  for (const row of rows) {
    process.stdout.write(`${renderRow(resolved.map((column) => column.value(row)))}\n`);
  }
  process.stdout.write(`${horizontal("└", "┴", "┘")}\n`);
}

function renderSourceTable(sourceCounts, terminalWidth, color) {
  const rows = sourceCounts.length > 0 ? sourceCounts : [{ source: "—", codeword: "—", count: 0 }];
  process.stdout.write(`${colorize("MOST FREQUENT COLLIDING SOURCE TERMS", BOLD, color)}\n`);
  renderTable(
    [
      { title: "Source term", width: 28, value: (item) => item.source, align: "left" },
      { title: "Reserved codeword", width: 28, value: (item) => item.codeword, align: "left" },
      {
        title: "Occurrences",
        width: 12,
        value: (item) => formatNumber(item.count),
        align: "right",
      },
    ],
    rows,
    terminalWidth,
    color,
  );
}

function validateReport(report) {
  const numericFields = [
    "documentCount",
    "characterCount",
    "tokenCount",
    "collisionCount",
    "documentsWithCollision",
    "collisionsPerMillionTokens",
  ];

  if (
    report === null ||
    typeof report !== "object" ||
    !Array.isArray(report.documents) ||
    !Array.isArray(report.sourceCounts) ||
    numericFields.some((field) => !Number.isFinite(report[field])) ||
    report.documents.some(
      (item) =>
        item === null ||
        typeof item !== "object" ||
        typeof item.label !== "string" ||
        !Number.isFinite(item.tokenCount) ||
        !Number.isFinite(item.collisionCount) ||
        !Number.isFinite(item.collisionsPerMillionTokens),
    )
  ) {
    throw new Error("Invalid collision report: unexpected or missing report fields");
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const report = JSON.parse(await readFile(options.input, "utf8"));
  validateReport(report);

  const documents = [...report.documents].sort(
    (left, right) =>
      right.collisionCount - left.collisionCount ||
      right.tokenCount - left.tokenCount ||
      left.label.localeCompare(right.label),
  );
  const collisions = documents.filter((document) => document.collisionCount > 0);
  const visible = documents.slice(0, options.top);
  const color = Boolean(process.stdout.isTTY && !process.env.NO_COLOR);
  const terminalWidth = Math.max(60, process.stdout.columns ?? 100);

  process.stdout.write(
    `${colorize("WORDWEAVE", BOLD, color)} ${colorize("/ CORPUS COLLISION ANALYSIS", DIM, color)}\n\n`,
  );
  process.stdout.write(`${colorize("SUMMARY", BOLD, color)}\n`);
  process.stdout.write(`  Documents scanned       ${formatNumber(report.documentCount)}\n`);
  process.stdout.write(`  Total tokens            ${formatNumber(report.tokenCount)}\n`);
  process.stdout.write(`  Total collisions        ${formatNumber(report.collisionCount)}\n`);
  process.stdout.write(
    `  Collision rate          ${report.collisionsPerMillionTokens.toFixed(3)} per million tokens\n`,
  );
  process.stdout.write(
    `  Documents with hits     ${formatNumber(report.documentsWithCollision)}\n\n`,
  );

  process.stdout.write("\n");
  renderSourceTable(report.sourceCounts, terminalWidth, color);
  process.stdout.write("\n");
  process.stdout.write(
    `${colorize(`DOCUMENTS (${visible.length}${visible.length === documents.length ? "" : ` of ${documents.length}`})`, BOLD, color)}\n`,
  );
  renderTable(
    [
      {
        title: "Document",
        flex: true,
        value: (item) => (options.fullPaths ? item.label : basename(item.label)),
        align: "left",
      },
      {
        title: "Tokens",
        width: 11,
        value: (item) => formatNumber(item.tokenCount),
        align: "right",
      },
      {
        title: "Collisions",
        width: 11,
        value: (item) => formatNumber(item.collisionCount),
        align: "right",
      },
      {
        title: "Per million",
        width: 11,
        value: (item) => item.collisionsPerMillionTokens.toFixed(3),
        align: "right",
      },
    ],
    visible,
    terminalWidth,
    color,
  );

  if (collisions.length === 0) {
    process.stdout.write(
      `\n${colorize("✓ No reserved-codeword collisions detected.", GREEN, color)}\n`,
    );
  } else {
    process.stdout.write(
      `\n${colorize(`! ${collisions.length} document(s) contain reserved-codeword collisions.`, RED, color)}\n`,
    );
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
