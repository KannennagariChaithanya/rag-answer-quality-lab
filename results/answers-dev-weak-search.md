# Answer results (dev questions, weak search)

Answers: gemini-3.5-flash-lite. Judge: openai/gpt-oss-120b. Search: keyword, 160-token chunks, top 5.

**Not yet validated:** the judge has not been compared with human labels.

| Measure | With documents | Without documents |
|---|---|---|
| Correct, one fact | 6/9 | 2/9 |
| Correct, several documents | 1/3 | 0/3 |
| Declined when there is no answer | 3/3 | 2/3 |
| All evidence retrieved | 8/12 | - |
| Faithful claims | 14/14 | - |
| Fully faithful answers | 8/8 | - |

## Wrong answers

| Question | Cause | Expected | Got |
|---|---|---|---|
| s20: How long a holiday can I take before I need special permission? | evidence was found; declined | Up to 25 consecutive calendar days, including weekends and holidays; longer needs special permission | The provided passages do not specify the maximum length of a holiday you can take before needing special permission; they only mention that taking Flexible PTO exceeding 25 consecutive calendar days requires special permission. |
| s24: Who has to approve a $4,000 Growth and Development request? | retrieval missed evidence; declined | Your manager and a VP | The provided passages do not specify who must approve a $4,000 Growth and Development request, though they state that all G&D applications require manager approval. |
| s30: What gift do I get for five years at GitLab? | retrieval missed evidence; declined | The option of a GitLab-branded computer backpack | The provided passages do not contain information about what gift to get for five years at GitLab. |
| m05: I'm going to a conference through the Growth and Development fund. Does the fund pay for my hotel, and what is the nightly limit? | retrieval missed evidence; answered anyway | No, the hotel is expensed separately under the travel policy; up to $300 USD per night | No, travel, lodging, and meals must be expensed separately following the existing travel expense policy, and the provided passages do not specify a nightly limit. |
| m10: How do GitLab's retirement contributions compare between Australia and New Zealand? | retrieval missed evidence; declined | Australia 12% of total salary (superannuation); New Zealand 3% of base salary (KiwiSaver) | The provided passages do not contain information about GitLab's retirement contributions for Australia, making a comparison impossible. |

## Unsupported claims

None.
