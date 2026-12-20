import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-web";

// Runs through WebAssembly, so it needs no native runtime or GPU.
const REPO = "Xenova/bge-small-en-v1.5";
const REVISION = "ea104dacec62c0de699686887e3f920caeb4f3e3";
export const MAX_TOKENS = 512;
const QUERY_PREFIX = "Represent this sentence for searching relevant passages: ";

async function modelFile(name: string): Promise<Buffer> {
  const path = `.models/${REVISION}/${name}`;
  if (!existsSync(path)) {
    console.log(`Downloading ${REPO}/${name}`);
    const res = await fetch(`https://huggingface.co/${REPO}/resolve/${REVISION}/${name}`);
    if (!res.ok) throw new Error(`Could not download ${name}: HTTP ${res.status}`);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, Buffer.from(await res.arrayBuffer()));
  }
  return readFileSync(path);
}

const once = <T>(make: () => Promise<T>) => {
  let value: Promise<T> | undefined;
  return () => (value ??= make());
};
const tokenizer = once(async () => {
  const [a, b] = await Promise.all(["tokenizer.json", "tokenizer_config.json"].map(modelFile));
  return new Tokenizer(JSON.parse(a.toString()), JSON.parse(b.toString()));
});
const session = once(async () => ort.InferenceSession.create(new Uint8Array(await modelFile("onnx/model_quantized.onnx"))));

/** Token count including the two special tokens the model adds. */
export async function loadTokenCounter(): Promise<(s: string) => number> {
  const tok = await tokenizer();
  const memo = new Map<string, number>();
  return (s) => {
    const n = memo.get(s) ?? tok.encode(s).ids.length;
    memo.set(s, n);
    return n;
  };
}

async function embed(texts: string[]): Promise<number[][]> {
  const [tok, model] = await Promise.all([tokenizer(), session()]);
  const out: number[][] = [];
  for (const text of texts) {
    const ids = tok.encode(text).ids;
    if (ids.length > MAX_TOKENS) throw new Error(`Text has ${ids.length} tokens; the model reads at most ${MAX_TOKENS}`);
    const tensor = (value: (i: number) => number) =>
      new ort.Tensor("int64", BigInt64Array.from(ids, (_, i) => BigInt(value(i))), [1, ids.length]);
    const result = await model.run({
      input_ids: tensor((i) => ids[i]),
      attention_mask: tensor(() => 1),
      token_type_ids: tensor(() => 0),
    });
    // BGE uses the first ([CLS]) token's vector, scaled to length 1.
    const { data, dims } = result.last_hidden_state;
    const cls = Array.from((data as Float32Array).slice(0, dims[2]));
    const length = Math.hypot(...cls);
    out.push(cls.map((x) => x / length));
  }
  return out;
}

export const embedQueries = (qs: string[]) => embed(qs.map((q) => QUERY_PREFIX + q));

/** Embed passages, reusing vectors on disk while the model and the texts are unchanged. */
export async function embedPassages(texts: string[], cacheDir = ".models/vectors"): Promise<number[][]> {
  const key = createHash("sha256").update(JSON.stringify([REVISION, texts])).digest("hex").slice(0, 16);
  const file = `${cacheDir}/${key}.json`;
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  const vectors = await embed(texts);
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(file, JSON.stringify(vectors));
  return vectors;
}
