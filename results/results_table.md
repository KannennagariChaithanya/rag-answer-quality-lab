# RAG Answer Quality Lab — Evaluation Results

## 1. Retrieval Evaluation

A hit means every passage required to answer the question was retrieved within the top-k chunks.

### Best Configuration: Hybrid Search, 400-Token Chunks

| Metric | Single-Fact Questions | Multi-Document Questions |
|---|---:|---:|
| Hit Rate@1 | 7/9 (77.8%) | Not reported |
| Hit Rate@3 | 7/9 (77.8%) | 2/3 (66.7%) |
| Hit Rate@5 | 9/9 (100%) | 3/3 (100%) |

### Retrieval Configuration Comparison

| Chunk Size | Search Method | Single @5 | Multi @5 |
|---|---|---:|---:|
| 160 | Keyword | 7/9 | 1/3 |
| 160 | Vector | 8/9 | 2/3 |
| 160 | Hybrid | 8/9 | 1/3 |
| 400 | Keyword | 8/9 | 2/3 |
| 400 | Vector | 8/9 | 3/3 |
| 400 | Hybrid | 9/9 | 3/3 |

## 2. Answer Evaluation

| Measure | With Documents | Without Documents |
|---|---:|---:|
| Correct, one fact | 9/9 | 2/9 |
| Correct, several documents | 3/3 | 0/3 |
| Declined when there is no answer | 3/3 | 2/3 |
| All evidence retrieved | 12/12 | Not applicable |
| Faithful claims | 20/20 | Not reported |
| Fully faithful answers | 12/12 | Not reported |

## 3. Evaluation Configuration

- Answer Generation Model: Gemini 3.5 Flash Lite
- Evaluation Judge: OpenAI GPT-OSS-120B
- Retrieval Strategy: Hybrid Search
- Chunk Size: 400 tokens
- Top-K: 5

## 4. Evaluation Limitation

The evaluation judge has not yet been validated against human labels. These results are preliminary development-set measurements and should not be interpreted as independently verified performance.