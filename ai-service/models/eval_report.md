# Evaluasi Kuantitatif Model Pencarian Semantik (100% From Scratch — PyTorch)

- **Dataset:** `1792` pasangan latih (`train_pairs.csv`) & `466` pasangan uji (`test_pairs.csv`), split 80:20 tanpa *data leakage* (0% irisan kueri).
- **Vocabulary Mandiri (`models/vocab.json`):** `1754` token (word-level + char 3-gram subword, tanpa pretrained tokenizer).
- **Loss Function:** Full-Catalog InfoNCE / Multiple Negatives Ranking Loss (`temperature=0.08`, `label_smoothing=0.05`).

| Model | Arsitektur (From Scratch) | Params | Hit@1 (%) | Hit@3 (%) | Hit@5 (%) | MRR | Avg Latency (ms) |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Model A (Baseline Neural)** | Embedding + Masked Mean Pool + Dual Projection | 255,808 | 81.97% | 92.92% | 96.14% | 0.8805 | 1.36 |
| **Model B (Main Candidate)** | Embedding + BiGRU + Attention/Max Pool + Dual Projection | 496,769 | 67.60% | 81.33% | 84.12% | 0.7563 | 7.52 |

**Model Terpilih:** **Model A (Mean Pooling Bi-Encoder)** (`models/best_custom_encoder.pt`) — `MRR = 0.8805`, `Hit@3 = 92.92%`, `Hit@5 = 96.14%`, latensi rata-rata `1.36 ms` (<500 ms target).
