import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import test from "node:test";

test("Команды чата и выход без ожидания конца ввода", async () => {
  const child = spawn(process.execPath, ["src/chat.ts"], { timeout: 5000 });
  let output = "";
  child.stdout.setEncoding("utf8").on("data", chunk => { output += chunk; });
  child.stdin.write("\n/debug\n/help\n/debug\n/exit\n");
  const [code] = await once(child, "close");
  assert.equal(code, 0);
  assert.match(output, /Отладка включена.*Неизвестная команда.*Отладка выключена/s);
});
