// Lightweight structured logger — no external deps.
// Output format: [speak:module] OP message  {data?}
// In prod, swap console.log → your preferred logger (Axiom, Pino, etc.)

type LogLevel = "info" | "warn" | "error";

function fmt(level: LogLevel, module: string, op: string, msg: string, data?: unknown) {
  const ts = new Date().toISOString();
  const prefix = `[speak:${module}]`;
  const line = `${ts} ${prefix} ${op.padEnd(20)} ${msg}`;
  if (data !== undefined) {
    if (level === "error") console.error(line, data);
    else if (level === "warn") console.warn(line, data);
    else console.log(line, data);
  } else {
    if (level === "error") console.error(line);
    else if (level === "warn") console.warn(line);
    else console.log(line);
  }
}

export function createLogger(module: string) {
  return {
    info: (op: string, msg: string, data?: unknown) => fmt("info", module, op, msg, data),
    warn: (op: string, msg: string, data?: unknown) => fmt("warn", module, op, msg, data),
    error: (op: string, msg: string, data?: unknown) => fmt("error", module, op, msg, data),
  };
}
