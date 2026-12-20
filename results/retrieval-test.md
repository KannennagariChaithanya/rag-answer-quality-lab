# Retrieval results (test questions)

A hit means **every** passage needed to answer is in the top k chunks.

| Chunk size (tokens) | Search | Single @1 | Single @3 | Single @5 | Multi @3 | Multi @5 |
|---|---|---|---|---|---|---|
| 160 | keyword | 10/21 | 14/21 | 15/21 | 2/7 | 2/7 |
| 160 | vector | 13/21 | 19/21 | 20/21 | 2/7 | 2/7 |
| 160 | hybrid | 12/21 | 18/21 | 19/21 | 2/7 | 2/7 |
| 400 | keyword | 11/21 | 17/21 | 18/21 | 2/7 | 2/7 |
| 400 | vector | 12/21 | 18/21 | 20/21 | 1/7 | 1/7 |
| 400 | hybrid | 13/21 | 20/21 | 20/21 | 2/7 | 3/7 |

Missed in the top 5:

- 160 tokens, keyword: s03, s05, s13, s16, s26, s29, m02, m03, m04, m06, m08
- 160 tokens, vector: s14, m02, m03, m04, m06, m08
- 160 tokens, hybrid: s14, s29, m02, m03, m04, m06, m08
- 400 tokens, keyword: s21, s26, s29, m02, m03, m04, m06, m08
- 400 tokens, vector: s18, m02, m03, m04, m06, m07, m08
- 400 tokens, hybrid: s18, m03, m04, m06, m08
