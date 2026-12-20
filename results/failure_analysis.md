# RAG Answer Quality Lab — Failure Analysis

## Approach

I developed a retrieval-augmented question-answering system using hybrid search, combining keyword-based and vector-based retrieval. I experimented with 160-token and 400-token chunks and evaluated retrieval at different top-k values. Gemini 3.5 Flash Lite generates answers, while OpenAI GPT-OSS-120B acts as the evaluation judge.

## Evaluation Findings

The best tested retrieval configuration was hybrid search with 400-token chunks and top-5 retrieval. It retrieved all required evidence for 9/9 single-fact questions and 3/3 multi-document questions.

The answer evaluation reported 9/9 correct single-fact answers, 3/3 correct multi-document answers, and 3/3 appropriate declines for unanswerable questions when documents were provided. It also reported 20/20 faithful claims and 12/12 fully faithful answers.

## What Didn't Work

Retrieval performance varied across chunk sizes and search strategies. With 160-token chunks, hybrid search retrieved all required evidence for only 8/9 single-fact questions and 1/3 multi-document questions at top-5. Keyword search with 160-token chunks also missed several questions, including s24, s30, m05, and m10.

Even with 400-token chunks, keyword retrieval missed s24 and m05 at top-5, while vector retrieval missed s20. The 400-token hybrid configuration had no top-5 misses in the reported development retrieval results.

The answer evaluator reported no wrong answers or unsupported claims. However, without retrieved documents, the system correctly declined only 2/3 unanswerable questions, indicating that abstention behavior could be improved.

## Possible Causes

Smaller chunks may separate information needed to answer multi-document questions. Keyword retrieval may miss semantically relevant passages when question wording differs from the document wording. Vector retrieval may also rank passages incorrectly when the query requires exact or multiple pieces of evidence.

These explanations are hypotheses based on the observed retrieval patterns and have not been independently confirmed.

## Limitations and Improvements

The evaluation dataset is limited, and the LLM judge has not been validated against human labels. I would expand the test set, manually review a sample of judged answers, experiment with chunk overlap and retrieval parameters, and improve abstention behavior. I would also test the system on more diverse and challenging questions.

## Conclusion

The experiments show that retrieval configuration affects RAG performance. Hybrid search with 400-token chunks and top-5 retrieval performed best among the tested configurations. Further testing and human validation are needed to establish reliability beyond the current development dataset.