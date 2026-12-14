/**
 * Recebe os alertas do teste controlado (faz o papel do Slack/Google Chat) e grava cada um,
 * uma linha JSON por alerta. Uso: node receptor-alertas.ts <porta> <arquivo>
 */
import { appendFileSync } from "node:fs";
import { createServer } from "node:http";

const [porta, arquivo] = process.argv.slice(2);
createServer((req, res) => {
  let corpo = "";
  req.setEncoding("utf8");
  req.on("data", (d: string) => (corpo += d));
  req.on("end", () => {
    if (req.method === "POST") appendFileSync(arquivo, `${corpo.replace(/\n/g, " ")}\n`);
    res.writeHead(204).end();
  });
}).listen(Number(porta), "127.0.0.1", () => console.log("receptor de alertas pronto"));
