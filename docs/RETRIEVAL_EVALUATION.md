# FinCheck V1 retrieval evaluation

Local evaluation on 2026-12-09 used public queries and disposable vector indexes. The final corpus contains 26 original passages and 52 localized records, with a 2,914-dimensional local TF-IDF vocabulary.

| Evaluation                                | Result                                                                                                  | Scope                                                                                                                                                                  |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Original regression queries               | Hybrid Recall@3 40/40. Keyword-only 34/40. Both rejected 12/12 negatives.                               | Known-case fixtures developed alongside the system                                                                                                                     |
| First bilingual holdout, before tuning    | Recall@3 6/12. Rejected 8/8 negatives. Structured intents and date/category pairs each 7/10.            | Separate prompts written by the implementation team                                                                                                                    |
| First holdout replay after fixes          | Recall@3 12/12. Rejected 8/8. Structured intents and date/category pairs each 10/10. Amount inputs 5/5. | Regression evidence after reviewing misses. The OTP item now points to a direct OJK advisory rather than a general investment-scam passage. No questions were removed. |
| Second bilingual education set, first run | Recall@3 10/12. Rejected 7/8 negatives.                                                                 | The release target was missed. Two in-scope paraphrases were missed and a tire-pressure question matched the inflation entry.                                          |
| Second set after tire-pressure guard      | Recall@3 10/12. Rejected 8/8 negatives.                                                                 | The rejection result is a replay after the fix. The two missed phrasings concern diversification and saving a little each payday.                                      |

The last local replay measured about **0.23 ms median** and **0.41 ms p95** for in-process retrieval across 20 prompts. This excludes startup, networking, page load and response construction. This small sample does not estimate real-world performance. The same implementation authored and scored the fixtures. Independent human review and a larger representative evaluation are still pending.

```powershell
node --import tsx scripts/evaluate-knowledge.ts --live-index
node --import tsx scripts/evaluate-v1-holdout.ts
node --import tsx scripts/evaluate-v1-holdout.ts --release
```

Financial accuracy and privacy checks run separately in [Grounded Assistant tests](../tests/grounded-copilot.test.ts) and [demo isolation tests](../tests/v1-demo.test.ts).
