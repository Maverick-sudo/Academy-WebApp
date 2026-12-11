# FlashAttention: Making Transformer Attention More Memory-Efficient

### Publication 05 · AI & LLM Engineering Series

> **In one sentence:** FlashAttention computes *exactly the same* attention as the textbook formula, but reorganises the work so the GPU never has to write the giant N × N score matrix out to its main memory and read it back again.

**Reading guide.** Three kinds of content appear in this article, and they are labelled so you can tell them apart:

- 📘 **From the notes**: ideas taken from the author's original learning notes (the "AI memoir").
- 🔬 **Research finding**: claims established in the published FlashAttention papers.
- 🧪 **Illustrative example**: numbers invented or computed here to build intuition. They are *not* benchmarks.

---

## Where we are in the series

| # | Publication | Question it answered |
|---|---|---|
| 01 | GPU Economics of LLM Inference | What does running a model cost, and why? |
| 02 | Prefill vs Decode | Why does an AI pause before it starts speaking? |
| 03 | The KV Cache | What memory does every generated token depend on? |
| 04 | MHA, GQA and MQA | How are attention heads structured, and how can they share keys/values? |
| **05** | **FlashAttention** | **How can the attention operation itself run with far less memory movement?** |
| 06 | State Space Models & Hybrids | What if we avoid attention's costs differently? |

Publication 04 changed *how many* key/value heads a model has. This publication leaves the model's structure alone and changes *how the attention calculation is executed*. The two ideas are independent, and they combine.

The question that drives this article:

> **Why does calculating attention require so much memory movement, and how can we reduce that movement without changing the fundamental attention operation?**

---

## 1. The attention problem

You have met Q, K and V before, so only a reminder is needed:

- **Query (Q):** what a token position is looking for.
- **Key (K):** an indexed description of what each position offers.
- **Value (V):** the information that actually gets passed along once a position is judged relevant.

For one attention head, with sequence length **N** and head dimension **d**, Q, K and V are each N × d matrices. Attention is three steps:

```text
S = Q Kᵀ / √d          (N × N matrix of scaled similarity scores)
P = softmax(S)         (softmax applied to each ROW of S)
O = P V                (N × d output)
```

**Row-wise softmax** matters for everything that follows. Row *i* of S holds how strongly token *i* matches every token it is allowed to look at. Softmax turns that row into positive weights that sum to 1. Each row is normalised on its own.

```text
Row i of S:   [ 1.0   3.0   2.0   5.0 ]
softmax  →    [0.015 0.112 0.041 0.831]     ← sums to 1
```

The GPU therefore needs to produce an output **O** from Q, K and V. Nothing in the maths says the matrices **S** and **P** must exist as complete objects in memory. They are intermediate results. Whether they get stored is an *implementation choice*, and that choice turns out to dominate performance.

> 🖼️ **[DIAGRAM 1 — Conventional Attention]**
> *Placeholder for the designer. Flow diagram:*
> ```text
> Q ─────┐
>        ├── QKᵀ ──> Attention Scores
> K ─────┘                 │
>                          ▼
>                        Softmax
>                          │
>                          ▼
>                          P
>                          │
> V ───────────────────────┤
>                          ▼
>                     Attention Output
> ```
> *Annotate the Scores and P boxes with "N × N".*

---

## 2. Why GPU memory becomes a bottleneck

### Two kinds of "memory"

A GPU does not have one memory. It has a hierarchy, and each level trades size for speed.

| Level | Where it lives | Relative size | Relative speed | Notes |
|---|---|---|---|---|
| **Registers** | Inside the compute units | Tiny | Fastest | Private to individual threads |
| **Shared memory / on-chip SRAM** | On the chip, per streaming multiprocessor | Small (kilobytes per multiprocessor) | Very fast | Explicitly managed by the kernel programmer |
| **HBM** (high-bandwidth memory) | Separate memory stacks next to the chip | Large (tens of gigabytes) | Much slower than on-chip | Holds weights, the KV cache, activations |
| **CPU system memory** | Across the PCIe link | Largest | Slowest of the four | Not involved in the attention kernel itself |

🔬 **Research finding.** The FlashAttention paper frames the problem in exactly these terms: smaller memory is faster, and an A100-class GPU pairs tens of gigabytes of HBM with a few megabytes of fast on-chip SRAM in total. (Exact figures differ per GPU model; check the vendor datasheet for your hardware.)

> ⚠️ **Do not treat these as interchangeable.** On-chip memory is not one uniform pool. Registers and shared memory differ in size, scope and how programmers control them. HBM is "close" to the GPU, yet it is *far* compared with SRAM.

> 🖼️ **[DIAGRAM 2 — GPU Memory Hierarchy]**
> ```text
>        GPU On-chip Memory
>        Registers / SRAM (shared memory)
>        Smaller, Faster
>               ▲
>               │ Data Movement
>               ▼
>        GPU HBM
>        Larger, Slower
>               ▲
>               │
>               ▼
>        CPU System Memory
> ```
> *Show registers and shared memory as separate boxes inside the on-chip block.*

### Capacity versus bandwidth

These are different limits, and the article's whole argument depends on separating them:

- **Capacity** is *how much* data fits. Running out of it produces out-of-memory failures.
- **Bandwidth** is *how fast* data moves between a memory and the compute units.

A workload can fit comfortably in HBM and still run slowly because the compute units sit idle waiting for data to arrive.

📘 **From the notes.** The notes make this same point for inference generally: FLOPs measure computation, bandwidth measures data-movement speed, and a GPU with powerful cores can be under-used because data is slow to arrive. Roofline reasoning formalises it: attainable performance = min(peak compute, bandwidth × arithmetic intensity).

### Compute-bound versus memory-bound

**Arithmetic intensity** is the amount of calculation performed per byte moved. Think of a chef:

- **Compute-bound:** the chef is slow at chopping, and ingredients wait on the counter. Hiring a faster chef helps.
- **Memory-bound:** the chef is fast, but the pantry is down the corridor and every ingredient requires a trip. A faster chef changes nothing; a nearer pantry does.

HBM is the corridor pantry. On-chip SRAM is the small counter in front of the chef. The counter is quick to reach but holds only a few things at once.

🔬 **Research finding.** The original paper observes that compute speed on modern GPUs has out-paced memory speed, and that most operations in a Transformer are bottlenecked by memory access rather than arithmetic. Softmax, masking and similar element-wise steps do very little arithmetic per byte, so they are especially memory-bound.

---

## 3. What happens during conventional attention?

A straightforward implementation executes the three equations as three separate GPU operations, each one reading from and writing to HBM:

| Step | Operation | HBM traffic |
|---|---|---|
| 1 | Compute S = QKᵀ / √d | Read Q, K → **write S** (N × N) |
| 2 | Softmax | **Read S** → **write P** (N × N) |
| 3 | Compute O = PV | **Read P**, read V → write O |

Real implementations add more passes (masking, dropout), each of which can read and write the full matrix again. The paper's profiling of a standard PyTorch implementation breaks the time into matrix multiplies, masking and softmax, and shows the element-wise steps taking a large share of it.

The paper's central diagnosis is that the dominant cost is not the multiplications themselves. It is **reading and writing the attention matrix to and from HBM**.

> 🖼️ **[DIAGRAM 3a — Conventional attention memory traffic]**
> *Show three kernels in sequence, with arrows to and from an "HBM" block labelled with the N × N matrices S and P.*

### Why N × N is a problem

For a sequence of N tokens, each head's score matrix has **N² entries**. Double the sequence length and the matrix is **four times** as large.

🧪 **Illustrative example** (16-bit values, one head, one sequence, one matrix; real workloads multiply this by batch size and number of heads):

| Sequence length N | Entries (N²) | Size at 2 bytes per entry |
|---|---|---|
| 1,024 | ≈ 1.05 million | ≈ 2 MiB |
| 4,096 | ≈ 16.8 million | 32 MiB |
| 32,768 | ≈ 1.07 billion | 2 GiB |

And standard attention materialises both S and P.

> ⚠️ **Quadratic, not exponential.** The notes this article builds on describe the memory as growing "exponentially". That is a slip. The score matrix grows *quadratically* (N²). Exponential growth (2ᴺ) would be astronomically worse and is not what happens. The notes' own later wording ("fundamental quadratic computation") is correct.

### Two different quadratics

Keep these separate, because later sections hinge on it:

1. **Storage:** a materialised score matrix costs O(N²) memory.
2. **Arithmetic:** computing every query-key pair costs O(N²) operations. Exact full attention does this no matter how it is implemented.

FlashAttention attacks the first and the *traffic* associated with it. It does not touch the second.

> ⚠️ **Conventional implementation ≠ the attention algorithm.** The *mathematics* of attention does not require storing S and P. A "standard" implementation stores them. Other implementations, including FlashAttention, need not.

---

## 4. The FlashAttention insight

🔬 **Research finding.** FlashAttention (Dao, Fu, Ermon, Rudra and Ré, NeurIPS 2022) argues that a missing principle was making attention algorithms **IO-aware**: carefully accounting for reads and writes between levels of GPU memory. Earlier efficiency work often cut floating-point operations (FLOPs) through approximation, yet FLOP reduction does not necessarily translate into wall-clock speed when memory access is the real cost.

FlashAttention computes **exact** attention. It is not an approximation of ordinary full attention.

### The idea: tiling

**Tiling** means cutting the matrices into small blocks (tiles) that fit in fast on-chip memory, doing all the work for a tile there, and only then moving on.

Instead of "compute all of S, then all of P, then all of O", FlashAttention takes one small block of queries and sweeps it across the keys and values block by block:

```text
for each block of queries Q_i (loaded once into SRAM):
    for each block of keys/values K_j, V_j (streamed into SRAM):
        compute the small score tile  S_ij = Q_i K_jᵀ / √d     ← lives in SRAM
        update running softmax statistics and a running output  ← lives in SRAM
    write the finished output block O_i to HBM (once)
```

> 📌 **A note on loop order.** The original paper places the loop over K/V blocks on the outside and the loop over Q blocks on the inside. The Q-block-first view above is easier to follow, and each output block is computed correctly either way. The loop arrangement was later revisited for better parallelism (Section 9).

Why blocks? Because a block of the score matrix is small enough to stay on-chip. The tile is created, used immediately, and discarded. It never travels to HBM.

### The one obstacle

There is a catch. Softmax is applied to a *whole row*, and a tile only contains a *slice* of a row. How can you normalise a row you have not finished seeing? That is exactly the problem online softmax solves (next section).

### Comparison

| | Conventional attention | FlashAttention |
|---|---|---|
| Strategy | Calculate whole matrices, store, reload | Process small tiles, keep running statistics |
| Full N × N score matrix in HBM? | Yes (S, then P) | **No** |
| Kernels | Several separate operations | One **fused** kernel |
| Result | Exact attention | **Exactly the same** attention |

> 🖼️ **[DIAGRAM 3 — Conventional Attention vs FlashAttention]**
> *Left panel: large S and P matrices drawn in an "HBM" block with arrows in and out. Right panel: small tiles inside an "SRAM" block, only Q, K, V in and O out of HBM.*

> 🖼️ **[DIAGRAM 4 — FlashAttention Tiling]**
> *Show a grid representing the (never-stored) N × N score matrix. Highlight one row of tiles. Show the Q block fixed, K/V blocks streaming past, and a running accumulator on the side.*

---

## 5. Online softmax: how FlashAttention combines results

This is the technical heart of the algorithm.

### Why softmax seems to need the whole row

Softmax of a row s = [s₁, …, s_N] is:

```text
softmax(s)ᵢ = exp(sᵢ) / Σⱼ exp(sⱼ)
```

The denominator needs every score. In practice, implementations also subtract the row maximum first for numerical stability, because exp of a large number overflows:

```text
softmax(s)ᵢ = exp(sᵢ − max(s)) / Σⱼ exp(sⱼ − max(s))
```

Now the denominator needs the **maximum of the whole row** as well. A tile that holds only part of the row cannot know either value. Or can it?

### The trick: keep running statistics and correct them

**Online softmax** processes the row in blocks while maintaining three running quantities per query row:

| Symbol | Meaning |
|---|---|
| `m` | the **maximum** score seen so far |
| `l` | the running **normalisation sum** Σ exp(s − m) |
| `a` | the running **weighted-value accumulator** Σ exp(s − m) · V |

For each new block with scores `s` and values `V_block`:

```text
m_new = max(m_old, max(s))          # update the running maximum
alpha = exp(m_old − m_new)          # how much to shrink the old results
p     = exp(s − m_new)              # unnormalised weights for the new block
l_new = alpha * l_old + sum(p)      # update the normalisation sum
a_new = alpha * a_old + p @ V_block # update the weighted-value accumulator

# after the last block:
output = a_new / l_new
```

Start with `m = −∞`, `l = 0`, `a = 0`.

### What each line does

- **`m_new`:** keeps exponentials small enough to be safe. This is the same stability trick as ordinary softmax, applied incrementally.
- **`alpha`:** the heart of the method. Everything accumulated so far was computed relative to the *old* maximum. If a new block reveals a larger maximum, the old results are too big by a known factor. Multiplying by `alpha = exp(m_old − m_new)` (a number between 0 and 1) re-expresses them relative to the new maximum. If the maximum did not change, `alpha = 1` and nothing needs correcting.
- **`p`:** the weights of the new block, measured against the up-to-date maximum.
- **`l` and `a`:** the same correction is applied to both the denominator and the weighted sum of values, so they stay consistent with each other. Dividing at the end gives exactly Σ softmax weights × V.

The key observation is that the output is a *ratio* of two sums, and both sums can be built up and rescaled block by block. No complete row of scores is ever required at once.

### 🧪 A worked example

One query row has four scores, split into two blocks of two. Each position has a 2-dimensional value vector.

```text
Block 1:  s = [1, 3]    V_block = [[1, 0],
                                   [0, 2]]
Block 2:  s = [2, 5]    V_block = [[3, 1],
                                   [2, 4]]
```

**Block 1** (initial state m = −∞, l = 0, a = 0):

| Quantity | Value |
|---|---|
| m_new | max(−∞, 3) = **3** |
| alpha | exp(−∞) = 0 (nothing old to shrink) |
| p | [exp(1−3), exp(3−3)] = [0.1353, 1.0000] |
| l | 0 + 1.1353 = **1.1353** |
| a | p @ V = [0.1353, 2.0000] |
| *Partial output a/l* | [0.119, 1.762] |

**Block 2** (a larger score, 5, appears, so the maximum changes):

| Quantity | Value |
|---|---|
| m_new | max(3, 5) = **5** |
| alpha | exp(3 − 5) = exp(−2) = **0.1353** |
| p | [exp(2−5), exp(5−5)] = [0.0498, 1.0000] |
| l | 0.1353 × 1.1353 + 1.0498 = **1.2034** |
| a | 0.1353 × [0.1353, 2.0] + p @ V = [0.0183, 0.2707] + [2.1494, 4.0498] = **[2.1677, 4.3205]** |
| **Output a/l** | **[1.8012, 3.5901]** |

**Check against ordinary softmax over all four scores at once:**

```text
P = softmax([1, 3, 2, 5]) = [0.0152, 0.1125, 0.0414, 0.8310]
O = P @ V_full            = [1.8012, 3.5901]      ✓ identical
```

Notice what block 2 did. The old partial result (built when 3 looked like the maximum) was *shrunk* by `alpha` once 5 turned up. After the correction, the two-block computation agrees with the one-shot computation. (Numbers above were verified by running the recurrence in code and comparing with the direct calculation.)

> 🖼️ **[DIAGRAM 5 — Online Softmax]**
> *Show three boxes labelled m, l, a. Block 1 arrives and fills them. Block 2 arrives, an arrow shows "rescale old values by α", then block 2's contribution is added. Final arrow: output = a / l.*

> ⚠️ **This is not a proof.** It shows the mechanism and an example. The correctness argument is that, at every step, `l` and `a` equal the exact sums for the blocks seen so far, expressed relative to the current `m`. The papers give the full treatment.

### Credit where due

📘 **From the notes**: the notes describe the idea as combining results using "an online Softmax calculation". Online (single-pass) softmax normalisation was developed before FlashAttention, and related memory-efficient attention work appeared in 2021–2022. FlashAttention's contribution was to pair it with tiling in an IO-aware, fused GPU kernel.

---

## 6. What FlashAttention actually improves

Three different quantities are easy to blur together. Keep them apart:

| Quantity | Meaning | Conventional attention | FlashAttention |
|---|---|---|---|
| **Memory traffic** | How much data moves between HBM and on-chip memory | Large: S and P written and re-read | **Much smaller** |
| **Intermediate memory footprint** | How much temporary attention data must be stored | O(N²) per head | **Linear in N** |
| **Arithmetic complexity** | How many mathematical operations | O(N²) | **Still O(N²)** |

🔬 **Research finding.**

- The paper proves FlashAttention needs **O(N²d²/M)** HBM accesses, where d is the head dimension and M is the on-chip SRAM size. The standard approach needs Ω(Nd + N²). For typical values of d and M, that is many times fewer accesses. The paper also gives a lower bound showing no exact attention algorithm can asymptotically improve on this number of HBM accesses over all SRAM sizes.
- The extra memory used is **linear** in sequence length, not quadratic.
- The arithmetic of exact attention is unchanged. The algorithm even performs *extra* FLOPs in the backward pass (below), and is still faster because it moves less data.

### Practical benefits

- **Fewer HBM reads and writes.** The headline benefit.
- **No stored N × N intermediates.** Longer sequences fit in the same memory.
- **Fused operations.** Scores, softmax and the value multiplication run in a single kernel, so intermediates stay on-chip between steps.
- **Often faster in practice.** The paper reports up to 7.6× faster attention computation versus a PyTorch baseline on GPT-2 in its benchmark, and end-to-end training speedups (about 15% on BERT-large at sequence length 512 relative to the MLPerf 1.1 training speed record, and about 3× on GPT-2 at sequence length 1K).

> ⚠️ **Benchmarks are specific.** These figures come from the original paper's A100-era hardware, particular models, sequence lengths and baseline implementations. They are not guarantees for your GPU or workload.

### A note on training: recomputation

Training needs a backward pass, which normally requires the attention matrix P to compute gradients. A conventional implementation saves P (N × N) for this. FlashAttention instead keeps only the output and a small set of per-row softmax statistics, and **recomputes** the needed tiles of attention on the fly in the backward pass, again inside fast on-chip memory.

This sounds wasteful, since it means extra arithmetic. The paper's point is that recomputing in SRAM is *faster* than reading a huge saved matrix back from HBM. It is the same lesson again: data movement can cost more than arithmetic.

> **Training versus inference.** Recomputation is a training-time concern. Inference has no backward pass.

---

## 7. What FlashAttention does not solve

This section matters as much as the previous one. FlashAttention is often described loosely, so here is what it does **not** do.

| Misconception | Reality |
|---|---|
| "It removes attention's quadratic cost." | **No.** Exact attention still compares every allowed query-key pair. Arithmetic stays O(N²). Only the intermediate *storage* drops to linear and the HBM *traffic* falls. |
| "It approximates attention." | **No.** The output matches standard attention (up to normal floating-point rounding differences). |
| "It eliminates the KV cache." | **No.** The KV cache stores keys and values of past tokens so they are not recomputed during generation. FlashAttention does not change that. |
| "It shrinks the model." | **No.** Model weights are as large as before. |
| "It raises the model's context limit." | **Not automatically.** A model's supported context depends on its architecture and training. FlashAttention can make long contexts *feasible to run*, not *valid for the model*. |
| "It is equally fast everywhere." | **No.** Gains depend on sequence length, GPU, precision, head dimension and kernel support. |

### Two different memories

Publication 03 covered the **KV cache**: persistent state, kept across generation steps, that grows with the number of cached tokens. Attention's **score matrix** is a different thing: *temporary* working data, created and discarded within one attention computation.

```text
KV cache                        Attention intermediates (S, P)
-------------------------       -------------------------------
Persistent across steps         Temporary within one computation
Grows with tokens cached        Grows with N × N when materialised
Reduced by GQA/MQA/KV quant.    Reduced by FlashAttention
```

📘 **From the notes.** The notes state this separation directly: FlashAttention can reduce attention-related memory traffic and temporary memory requirements, but it does not remove the quadratic computation of full attention, and it does not eliminate the KV cache.

> ⚠️ **Do not confuse FlashAttention with GQA, MQA or KV-cache quantisation.** GQA/MQA (Publication 04) reduce *how much key/value data exists*. KV-cache quantisation reduces *how many bytes* each stored element takes. FlashAttention changes *how the attention operation moves data*. They solve different problems, and they stack.

> 🖼️ **[DIAGRAM 6 — What FlashAttention Changes]**
> *Four-row comparison: Memory traffic ↓ (reduced); Intermediate memory ↓ (quadratic → linear); Arithmetic complexity = (unchanged, still quadratic); KV-cache requirements = (unchanged). Use a "reduced" arrow only on the first two rows, and "unchanged" markers on the last two, so no arrow implies all quadratic costs vanish.*

---

## 8. Why this matters for LLM inference

Inference has two phases (Publication 02), and FlashAttention does not help them equally.

**Prefill (prompt processing).** The model processes many prompt tokens at once, so attention really is an N × N computation over the prompt. This is where the score-matrix problem is largest, and where an IO-aware kernel matters most, especially for long prompts. Reduced intermediate memory also leaves more GPU memory for other runtime needs.

**Decode (token generation).** Each step processes *one new token* against the cached keys and values. The score "matrix" is one row of length N, not N × N, so there is no large matrix to avoid materialising. The dominant cost during decode is typically streaming the KV cache and model weights from memory (Publications 02 and 03). So FlashAttention-style tiling does not deliver the same benefit here, and it would be wrong to claim it automatically speeds up token generation.

> ⚠️ Gains depend on the deployment. Prompt length, batch size, GPU architecture, numeric precision, head dimension and the kernel implementation all affect the result. Some inference runtimes expose FlashAttention as a configurable option, and whether it is used depends on model architecture, GPU support and kernel availability. 🧪 *Example: a long-document summarisation service with 30,000-token prompts and short answers spends much of its time in prefill, so attention kernel efficiency is a major lever. A chatbot with short prompts and long answers spends most of its time in decode, where other factors dominate.*

The FlashAttention-3 paper itself lists optimising for LLM inference as future work, which is a useful reminder that the first three versions were driven mainly by training and large-batch workloads.

📘 **From the notes**, the engineer's checklist: FlashAttention "depends on model architecture, context length, GPU and supported kernel configuration". Benchmark your own setup, and keep separate the questions "does it fit in memory?" and "is it fast?".

---

## 9. FlashAttention-2 and FlashAttention-3

The idea of IO-aware exact attention stayed; later versions improved how well it exploits the hardware.

| Version | Main contribution | Source claims (specific to stated hardware) |
|---|---|---|
| **FlashAttention** (2022) | IO-aware exact attention via tiling, online softmax and reduced HBM access | Up to 7.6× faster attention than a PyTorch baseline (GPT-2 benchmark, A100) |
| **FlashAttention-2** (Dao, 2023; ICLR 2024) | Better **parallelism and work partitioning**: fewer non-matmul FLOPs, parallelising even a single head across GPU thread blocks, and splitting work between warps inside a block to cut communication through shared memory | Around 2× faster than FlashAttention, reaching 50–73% of theoretical peak FLOPs/s on A100; up to 225 TFLOPs/s end-to-end in GPT-style training (72% model FLOPs utilisation). FlashAttention-1 had reached only about 25–40% of peak |
| **FlashAttention-3** (Shah et al., NeurIPS 2024) | Exploits **asynchrony** and **low precision** on NVIDIA Hopper GPUs: overlapping data movement and computation with warp specialisation, interleaving matmul and softmax, and FP8 with block quantisation and incoherent processing | 1.5–2.0× over FlashAttention-2 on H100 in the paper's benchmarks; FP8 reaching roughly 1.2–1.3 PFLOPs/s depending on paper version; FP8 error 2.6× lower than a baseline FP8 attention |

Conceptually:

- **FA-1** asked: *how do we avoid moving the big matrix?*
- **FA-2** asked: *now that traffic is low, are all the GPU's compute units kept busy?* It found they were not (poor work partitioning wasted capacity), and fixed it.
- **FA-3** asked: *can we use the newest hardware's ability to do different things at the same time (moving data while computing) and to compute in lower precision?*

> ⚠️ **Version caveats.** The FlashAttention-3 paper's reported peak BF16/FP16 throughput differs between sources (about 740 vs 840 TFLOPs/s appear in different versions), so this article quotes only the range and omits a single headline number. FA-3's techniques are described for Hopper-class hardware, so they do not automatically apply to older GPUs. These are original-paper figures on specific GPUs, not universal guarantees.

---

## 10. The bigger picture

Four lessons to take with you:

1. **Attention is a systems problem, not only a maths problem.** The same equations can be executed in ways that differ enormously in speed.
2. **The memory hierarchy shapes the algorithm.** A small, fast on-chip memory and a large, slower HBM mean *where* intermediate values live matters as much as *what* is computed.
3. **Reducing data movement can matter as much as reducing arithmetic.** FlashAttention even does *extra* arithmetic (recomputation) to save memory traffic, and wins.
4. **Algorithm and hardware must be designed together.** Each FlashAttention version tracked changes in GPU architecture.

The takeaway from the handoff, restated: **making an AI model faster is not always about reducing the number of calculations. Sometimes the bigger improvement comes from changing how those calculations interact with memory.**

### Coming next: Publication 06

FlashAttention makes *exact full attention* cheaper to run, but full attention still compares every pair of tokens, and the KV cache still grows with context. Publication 06 asks a different question: what if some layers did not use attention at all? We will look at **State Space Models** and **hybrid architectures**, which keep a fixed-size running state instead of an ever-growing cache, and why many modern designs mix both approaches.

---

## Notes on accuracy and corrections

- **Corrected from the notes:** the notes' wording that attention memory grows "exponentially" is replaced with "quadratically".
- **Source-derived:** the notes' points on tiling, online softmax, HBM/on-chip movement, KV-cache distinction and configuration-dependent performance are preserved.
- **Kept deliberately imprecise:** exact SRAM/HBM sizes and bandwidths, since they vary by GPU.
- **Not re-verified in this session:** the attribution of online-softmax and memory-efficient-attention precursors (Section 5 credit note), the details of FlashAttention-2's loop reorganisation (deliberately not claimed), and the precise statement of what the backward pass stores (described at the level of the original paper's idea). Worth a quick check before publication.

## References

1. Tri Dao, Daniel Y. Fu, Stefano Ermon, Atri Rudra, Christopher Ré. *FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness.* NeurIPS 2022. https://arxiv.org/abs/2205.14135 · https://proceedings.neurips.cc/paper/2022/hash/67d57c32e20fd0a7a302cb81d36e40d5-Abstract-Conference.html
2. Tri Dao. *FlashAttention-2: Faster Attention with Better Parallelism and Work Partitioning.* ICLR 2024. https://arxiv.org/abs/2307.08691
3. Jay Shah, Ganesh Bikshandi, Ying Zhang, Vijay Thakkar, Pradeep Ramani, Tri Dao. *FlashAttention-3: Fast and Accurate Attention with Asynchrony and Low-precision.* NeurIPS 2024. https://arxiv.org/abs/2407.08608
4. Author's learning notes ("AI memoir refine.md"), attention optimisation section.
