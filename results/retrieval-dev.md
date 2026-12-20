# Retrieval results (dev questions)

A hit means **every** passage needed to answer is in the top k chunks.

| Chunk size (tokens) | Search | Single @1 | Single @3 | Single @5 | Multi @3 | Multi @5 |
|---|---|---|---|---|---|---|
| 160 | keyword | 5/9 | 7/9 | 7/9 | 1/3 | 1/3 |
| 160 | vector | 5/9 | 7/9 | 8/9 | 1/3 | 2/3 |
| 160 | hybrid | 6/9 | 8/9 | 8/9 | 1/3 | 1/3 |
| 400 | keyword | 8/9 | 8/9 | 8/9 | 2/3 | 2/3 |
| 400 | vector | 6/9 | 8/9 | 8/9 | 2/3 | 3/3 |
| 400 | hybrid | 7/9 | 7/9 | 9/9 | 2/3 | 3/3 |

Missed in the top 5:

- 160 tokens, keyword: s24, s30, m05, m10
- 160 tokens, vector: s15, m05
- 160 tokens, hybrid: s24, m05, m10
- 400 tokens, keyword: s24, m05
- 400 tokens, vector: s20
- 400 tokens, hybrid: none
