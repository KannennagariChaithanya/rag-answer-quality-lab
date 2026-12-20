# RAG Answer Quality Lab

Question answering over 32 pages of the GitLab employee handbook, with an evaluation that shows
whether a wrong answer came from the search step or from the model.

**Status: in progress.** The 15 tuning questions are scored. On the 35 test questions, retrieval is
scored and the answers are still being judged, because the judge's free tier allows 100 requests a day.

## Run it

You need Node 24 or later. The retrieval evaluation needs no API key.

```
npm install
npm test
npm run eval:retrieval        # compares search methods; the first run downloads a 34 MB model
```

To ask questions or score answers, copy `.env.example` to `.env` and add a Gemini key and a Groq key.

```
npm run check-keys
npm run ask -- "How much can I spend on a hotel?"
npm run eval:answers          # tuning questions
```

Every model response is saved in `results/responses`, so repeating an evaluation with the same
questions, documents and prompts makes no API calls. If a free daily limit runs out, run the same
command later and it continues where it stopped.

## How it works

1. **Documents.** `corpus/` holds unchanged handbook pages from one fixed commit (see `corpus/SOURCE.md`).
2. **Chunks.** Each page is split at headings into chunks of up to 400 tokens, labelled with the page title and section.
3. **Search.** Keyword search (BM25) and embedding search (bge-small-en-v1.5) are merged by reciprocal rank fusion. The top 5 chunks go to the model.
4. **Answer.** Gemini 3.5 Flash-Lite answers from those chunks, cites them, or says the answer is not there.
5. **Judge.** gpt-oss-120b, from a different company, scores the answers.

## What is measured

| Measure | Meaning |
|---|---|
| Retrieval hit-rate | Every passage needed to answer is in the top k chunks |
| Faithfulness | Share of the answer's claims that the retrieved passages support |
| Correctness | The answer matches a reference answer. Scored separately, because an answer can match its source and still be wrong |
| Declined | The model says so when the documents do not contain the answer |
| Without documents | The same questions with no passages, to show what the model already knew |

There are 50 questions: 30 need one fact, 10 need several documents and 10 have no answer in the
documents. 15 are for tuning and 35 for the final test. Fifteen test questions are deliberately harder:
everyday wording, exceptions, calculations, false assumptions, three documents, or an answer that exists
only for a different country. They were added after the tuning questions scored 15/15 and before any test
question was run. Each answerable question is tied to an exact
quote from its source, so changing the chunk size does not invalidate it.

## Results

- [Retrieval, tuning questions](results/retrieval-dev.md)
- [Retrieval, test questions](results/retrieval-test.md)
- [Answers, tuning questions](results/answers-dev.md)
- [Answers with the weakest search set-up, tuning questions](results/answers-dev-weak-search.md)

## Limits

- The question set is small. On the 35 test questions, one question moves a score by about 3 points, so results are shown as counts.
- The judge is a model and makes mistakes. It has not been compared with human labels yet.

## Licence of the documents

The handbook pages are copyright GitLab B.V. and used under the MIT licence in `corpus/LICENSE-GitLab`.

## Evaluation

The system was evaluated using development questions covering single-fact,
multi-document, and unanswerable scenarios.

The best tested retrieval configuration was hybrid search with 400-token
chunks and top-5 retrieval.

| Metric | Result |
|---|---:|
| Single-fact Hit Rate@5 | 9/9 (100%) |
| Multi-document Hit Rate@5 | 3/3 (100%) |
| Correct single-fact answers with documents | 9/9 |
| Correct multi-document answers with documents | 3/3 |
| Appropriate declines with documents | 3/3 |
| Faithful claims | 20/20 |
| Fully faithful answers | 12/12 |

The LLM-based judge has not been validated against human labels.
These results are preliminary development-set measurements.

### Evaluation Reports

- [Answer Evaluation](results/answers-dev.md)
- [Retrieval Evaluation](results/retrieval-dev.md)
- [Consolidated Results Table](results/results_table.md)
- [Failure Analysis](results/failure_analysis.md)