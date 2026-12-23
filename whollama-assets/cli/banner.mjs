// Banner Whollama, tanpa dependensi (ESM)
const ART = [" █   █", "▄█▄▄▄█▄▄", "████▀████▄", "█████████▀", "█████", "█████"];

export function banner({ stream = process.stdout, version = "" } = {}) {
  const color = stream.isTTY && !("NO_COLOR" in process.env) && process.env.TERM !== "dumb";
  const green = (s) => (color ? `\x1b[32m${s}\x1b[39m` : s);
  const bold = (s) => (color ? `\x1b[1m${s}\x1b[22m` : s);
  const title = bold("whollama") + green(".") + (version ? ` v${version}` : "");
  const side = { 2: title, 3: "the right Ollama model for your machine" };
  return ART.map((line, i) => `  ${green(line.padEnd(12))}${side[i] ?? ""}`).join("\n");
}
